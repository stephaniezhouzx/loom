import { createRemoteJWKSet, jwtVerify } from 'jose'

const HTML_CONTENT_TYPE = 'text/html'

const relationshipStages = new Set(['prospect', 'first_collab', 'ongoing'])
const creatorLevels = new Set(['S', 'A', 'B', 'C'])
const creatorCategories = new Set(['框类', '厨房用品'])
const creatorStores = new Set(['CRDC', 'FINE', 'NORA'])
const snapshotWindows = new Set(['7d', '30d', 'custom'])
const followReasons = new Set([
  'content_quality',
  'similar_product_sales',
  'both',
  'other',
])
const accessJwkSets = new Map()

function json(data, status = 200) {
  return Response.json(data, { status })
}

function error(message, status = 400) {
  return json({ error: message }, status)
}

function getDevUserId(env) {
  return env.DEV_USER_ID || null
}

function getAccessJwkSet(teamDomain) {
  let jwkSet = accessJwkSets.get(teamDomain)

  if (!jwkSet) {
    jwkSet = createRemoteJWKSet(
      new URL(`${teamDomain.replace(/\/$/, '')}/cdn-cgi/access/certs`),
    )
    accessJwkSets.set(teamDomain, jwkSet)
  }

  return jwkSet
}

async function getCurrentUser(request, env) {
  const userId = getDevUserId(env)

  if (userId) {
    const user = await env.DB.prepare(
      'SELECT id, name, role FROM users WHERE id = ? AND is_active = 1',
    )
      .bind(userId)
      .first()

    return user
  }

  if (!env.POLICY_AUD || !env.TEAM_DOMAIN) {
    return null
  }

  const token = request.headers.get('cf-access-jwt-assertion')
  if (!token) {
    return null
  }

  try {
    const { payload } = await jwtVerify(token, getAccessJwkSet(env.TEAM_DOMAIN), {
      issuer: env.TEAM_DOMAIN,
      audience: env.POLICY_AUD,
    })
    const email = optionalText(payload.email)?.toLocaleLowerCase()

    if (!email) {
      return null
    }

    return env.DB.prepare(
      'SELECT id, name, role FROM users WHERE email = ? AND is_active = 1',
    )
      .bind(email)
      .first()
  } catch {
    return null
  }
}

async function requireCurrentUser(request, env) {
  const user = await getCurrentUser(request, env)

  if (!user) {
    return {
      response: error(
        'You must sign in with an authorized Loom account.',
        403,
      ),
    }
  }

  return { user }
}

async function readJson(request) {
  try {
    return { body: await request.json() }
  } catch {
    return { response: error('Request body must be valid JSON.') }
  }
}

function optionalText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function requiredText(value, fieldName) {
  const text = optionalText(value)
  return text ? { value: text } : { response: error(`${fieldName} is required.`) }
}

function requiredDate(value, fieldName) {
  const result = requiredText(value, fieldName)
  if (result.response) return result

  const date = result.value.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(`${date}T00:00:00Z`).getTime())) {
    return { response: error(`${fieldName} must be a valid date.`) }
  }

  return { value: date }
}

function dateAfter(date, days) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

function dueAt(date) {
  return `${date}T16:00:00.000Z`
}

function getUsernameFromValue(value) {
  const username = optionalText(value)?.replace(/^@/, '').toLocaleLowerCase()
  return username && /^[a-z0-9._]+$/.test(username) ? username : null
}

async function findWorkflowAssignee(env, role, fallbackUserId) {
  const assignee = await env.DB.prepare(
    'SELECT id FROM users WHERE role = ? AND is_active = 1 ORDER BY created_at ASC LIMIT 1',
  )
    .bind(role)
    .first()

  return assignee?.id ?? fallbackUserId
}

function workflowTask({
  id = crypto.randomUUID(),
  creatorId,
  sampleId,
  taskType,
  title,
  description,
  assigneeId,
  dueDate,
  priority = 2,
}) {
  return {
    id,
    statement: `INSERT INTO tasks (
      id, creator_id, sample_id, task_type, title, description,
      assigned_to_user_id, due_at, priority, source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'workflow_rule')`,
    values: [
      id,
      creatorId,
      sampleId,
      taskType,
      title,
      description,
      assigneeId,
      dueAt(dueDate),
      priority,
    ],
  }
}

function getUsername(profileUrl) {
  try {
    const url = new URL(profileUrl)
    const username = url.pathname
      .split('/')
      .find((segment) => segment.startsWith('@'))
      ?.slice(1)

    return username?.toLocaleLowerCase() ?? null
  } catch {
    return null
  }
}

function validateCreatorPayload(body, { allowPartial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { response: error('Request body must be an object.') }
  }

  const updates = []
  const values = []

  const addText = (bodyKey, column, required = false) => {
    if (!(bodyKey in body) && !required) {
      return null
    }

    const result = requiredText(body[bodyKey], bodyKey)
    if (result.response) {
      return result
    }

    updates.push(`${column} = ?`)
    values.push(result.value)
    return null
  }

  const nameResult = addText('name', 'name', !allowPartial)
  if (nameResult?.response) return nameResult

  if ('category' in body || !allowPartial) {
    const category = requiredText(body.category, 'category')
    if (category.response) return category
    if (!creatorCategories.has(category.value)) {
      return { response: error('category is invalid.') }
    }

    updates.push('category = ?')
    values.push(category.value)
  }

  if ('store' in body || !allowPartial) {
    const store = requiredText(body.store, 'store')
    if (store.response) return store
    if (!creatorStores.has(store.value)) {
      return { response: error('store is invalid.') }
    }

    updates.push('store = ?')
    values.push(store.value)
  }

  if ('profileUrl' in body || !allowPartial) {
    const profileUrl = requiredText(body.profileUrl, 'profileUrl')
    if (profileUrl.response) return profileUrl

    const username = getUsername(profileUrl.value)
    if (!username) {
      return { response: error('profileUrl must include a TikTok @username.') }
    }

    updates.push('profile_url = ?', 'username = ?')
    values.push(profileUrl.value, username)
  }

  if ('relationshipStage' in body || !allowPartial) {
    if (!relationshipStages.has(body.relationshipStage)) {
      return { response: error('relationshipStage is invalid.') }
    }

    updates.push('relationship_stage = ?')
    values.push(body.relationshipStage)
  }

  if ('level' in body) {
    if (body.level !== null && !creatorLevels.has(body.level)) {
      return { response: error('level is invalid.') }
    }

    updates.push('level = ?')
    values.push(body.level)
  }

  if ('followReason' in body) {
    if (body.followReason !== null && !followReasons.has(body.followReason)) {
      return { response: error('followReason is invalid.') }
    }

    updates.push('follow_reason = ?')
    values.push(body.followReason)
  }

  if ('whatsappPhone' in body) {
    const whatsappPhone = optionalText(body.whatsappPhone)
    if (
      whatsappPhone &&
      (whatsappPhone.length > 32 || !/^\+?[0-9()\s.-]{7,32}$/.test(whatsappPhone))
    ) {
      return { response: error('whatsappPhone is invalid.') }
    }

    updates.push('whatsapp_phone = ?')
    values.push(whatsappPhone)
  }

  for (const [bodyKey, column] of [
    ['followReasonDetail', 'follow_reason_detail'],
    ['notes', 'notes'],
  ]) {
    if (bodyKey in body) {
      updates.push(`${column} = ?`)
      values.push(optionalText(body[bodyKey]))
    }
  }

  const stageIndex = updates.indexOf('relationship_stage = ?')
  const levelIndex = updates.indexOf('level = ?')
  if (stageIndex !== -1 && values[stageIndex] === 'prospect' && levelIndex !== -1) {
    values[levelIndex] = null
  }

  return { updates, values }
}

function creatorSelect() {
  return `
    SELECT
      c.id,
      c.platform,
      c.username,
      c.name,
      c.profile_url AS profileUrl,
      c.whatsapp_phone AS whatsappPhone,
      c.avatar_url AS avatarUrl,
      c.category,
      c.store,
      c.relationship_stage AS relationshipStage,
      c.level,
      c.follow_reason AS followReason,
      c.follow_reason_detail AS followReasonDetail,
      c.notes,
      c.created_at AS createdAt,
      c.updated_at AS updatedAt,
      c.archive_status AS archiveStatus,
      (
        SELECT snapshot.order_count
        FROM performance_snapshots snapshot
        WHERE snapshot.creator_id = c.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestOrderCount,
      (
        SELECT snapshot.gmv
        FROM performance_snapshots snapshot
        WHERE snapshot.creator_id = c.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestGmv,
      (
        SELECT snapshot.window_type
        FROM performance_snapshots snapshot
        WHERE snapshot.creator_id = c.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestWindowType,
      (
        SELECT snapshot.observed_at
        FROM performance_snapshots snapshot
        WHERE snapshot.creator_id = c.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestVerifiedAt,
      u.name AS ownerName,
      COUNT(sample.id) AS collaborationCount
    FROM creators c
    JOIN users u ON u.id = c.owner_user_id
    LEFT JOIN sample_shipments sample ON sample.creator_id = c.id
  `
}

async function listCreators(env, user) {
  const results = await env.DB.prepare(
    `${creatorSelect()}
      WHERE (
          c.owner_user_id = ?
          OR EXISTS (
            SELECT 1 FROM user_data_access access
            WHERE access.user_id = ? AND access.owner_user_id = c.owner_user_id
          )
        )
        AND c.archived_at IS NULL
        AND c.archive_status = 'approved'
      GROUP BY c.id
      ORDER BY c.updated_at DESC`,
  )
    .bind(user.id, user.id)
    .all()

  return json({ creators: results.results })
}

async function getCreator(env, user, creatorId) {
  const creator = await env.DB.prepare(
    `${creatorSelect()}
      WHERE c.id = ?
        AND (
          c.owner_user_id = ?
          OR EXISTS (
            SELECT 1 FROM user_data_access access
            WHERE access.user_id = ? AND access.owner_user_id = c.owner_user_id
          )
        )
        AND c.archived_at IS NULL
      GROUP BY c.id`,
  )
    .bind(creatorId, user.id, user.id)
    .first()

  return creator ? json({ creator }) : error('Creator not found.', 404)
}

async function createCreator(request, env, user) {
  const parsed = await readJson(request)
  if (parsed.response) return parsed.response

  const validation = validateCreatorPayload(parsed.body)
  if (validation.response) return validation.response

  const stageIndex = validation.updates.indexOf('relationship_stage = ?')
  const levelIndex = validation.updates.indexOf('level = ?')
  if (validation.values[stageIndex] === 'prospect' && levelIndex === -1) {
    validation.updates.push('level = ?')
    validation.values.push(null)
  }

  const creatorId = crypto.randomUUID()
  const taskId = crypto.randomUUID()
  const columns = ['id', 'platform', 'owner_user_id']
  const placeholders = ['?', "'tiktok'", '?']
  const values = [creatorId, user.id]

  for (let index = 0; index < validation.updates.length; index += 1) {
    columns.push(validation.updates[index].replace(' = ?', ''))
    placeholders.push('?')
    values.push(validation.values[index])
  }

  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO creators (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`,
      ).bind(...values),
      env.DB.prepare(
        `INSERT INTO tasks (
          id, creator_id, task_type, title, assigned_to_user_id, due_at, priority, source
        ) VALUES (?, ?, 'contact', ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 1, 'workflow_rule')`,
      ).bind(
        taskId,
        creatorId,
        `首次联系 ${validation.values[validation.updates.indexOf('name = ?')]}`,
        user.id,
      ),
    ])
  } catch (caughtError) {
    if (String(caughtError).includes('UNIQUE constraint failed')) {
      return error('A creator with this TikTok username already exists.', 409)
    }

    throw caughtError
  }

  const creator = await env.DB.prepare(
    `${creatorSelect()}
      WHERE c.id = ? AND c.owner_user_id = ?
      GROUP BY c.id`,
  )
    .bind(creatorId, user.id)
    .first()

  return json({ creator }, 201)
}

async function updateCreator(request, env, user, creatorId) {
  const parsed = await readJson(request)
  if (parsed.response) return parsed.response

  const validation = validateCreatorPayload(parsed.body, { allowPartial: true })
  if (validation.response) return validation.response
  if (validation.updates.length === 0) return error('No fields to update.')

  const stageIndex = validation.updates.indexOf('relationship_stage = ?')
  const levelIndex = validation.updates.indexOf('level = ?')
  if (stageIndex !== -1 && validation.values[stageIndex] === 'prospect') {
    if (levelIndex === -1) {
      validation.updates.push('level = ?')
      validation.values.push(null)
    } else {
      validation.values[levelIndex] = null
    }
  }

  validation.updates.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')")

  try {
    const result = await env.DB.prepare(
      `UPDATE creators
       SET ${validation.updates.join(', ')}
       WHERE id = ?
         AND archived_at IS NULL
         AND (
           owner_user_id = ?
           OR EXISTS (
             SELECT 1 FROM user_data_access access
             WHERE access.user_id = ?
               AND access.owner_user_id = creators.owner_user_id
               AND access.can_edit = 1
           )
         )`,
    )
      .bind(...validation.values, creatorId, user.id, user.id)
      .run()

    if (result.meta.changes === 0) return error('Creator not found.', 404)
  } catch (caughtError) {
    if (String(caughtError).includes('UNIQUE constraint failed')) {
      return error('A creator with this TikTok username already exists.', 409)
    }

    throw caughtError
  }

  const creator = await env.DB.prepare(
    `${creatorSelect()}
      WHERE c.id = ?
        AND (
          c.owner_user_id = ?
          OR EXISTS (
            SELECT 1 FROM user_data_access access
            WHERE access.user_id = ? AND access.owner_user_id = c.owner_user_id
          )
        )
      GROUP BY c.id`,
  )
    .bind(creatorId, user.id, user.id)
    .first()

  return json({ creator })
}

async function archiveCreator(env, user, creatorId) {
  const result = await env.DB.prepare(
    `UPDATE creators
     SET archived_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ?
       AND archived_at IS NULL
       AND (
         owner_user_id = ?
         OR EXISTS (
           SELECT 1 FROM user_data_access access
           WHERE access.user_id = ?
             AND access.owner_user_id = creators.owner_user_id
             AND access.can_edit = 1
         )
       )`,
  )
    .bind(creatorId, user.id, user.id)
    .run()

  return result.meta.changes === 0
    ? error('Creator not found.', 404)
    : new Response(null, { status: 204 })
}

function sampleSelect() {
  return `
    SELECT
      sample.id,
      sample.creator_id AS creatorId,
      (
        SELECT COUNT(*)
        FROM sample_shipments earlier
        WHERE earlier.creator_id = sample.creator_id
          AND (
            earlier.registered_at < sample.registered_at
            OR (earlier.registered_at = sample.registered_at AND earlier.created_at <= sample.created_at)
          )
      ) AS collaborationNumber,
      creator.username AS creatorUsername,
      creator.name AS creatorName,
      creator.profile_url AS creatorProfileUrl,
      creator.avatar_url AS creatorAvatarUrl,
      creator.category AS creatorCategory,
      sample.store,
      sample.product,
      sample.contact_bd_name AS contactBdName,
      sample.registered_at AS registeredAt,
      sample.shipped_at AS shippedAt,
      sample.received_at AS receivedAt,
      sample.video_published_at AS videoPublishedAt,
      sample.video_count AS videoCount,
      sample.workflow_stage AS workflowStage,
      sample.notes,
      sample.status_updated_at AS statusUpdatedAt,
      (
        SELECT snapshot.order_count
        FROM performance_snapshots snapshot
        WHERE snapshot.sample_id = sample.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestOrderCount,
      (
        SELECT snapshot.gmv
        FROM performance_snapshots snapshot
        WHERE snapshot.sample_id = sample.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestGmv,
      (
        SELECT snapshot.window_type
        FROM performance_snapshots snapshot
        WHERE snapshot.sample_id = sample.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestWindowType,
      (
        SELECT snapshot.observed_at
        FROM performance_snapshots snapshot
        WHERE snapshot.sample_id = sample.id
        ORDER BY snapshot.observed_at DESC, snapshot.created_at DESC
        LIMIT 1
      ) AS latestVerifiedAt,
      creator.archive_status AS archiveStatus
    FROM sample_shipments sample
    JOIN creators creator ON creator.id = sample.creator_id
  `
}

async function listSamples(env, user) {
  const results = await env.DB.prepare(
    `${sampleSelect()}
      WHERE (
          creator.owner_user_id = ?
          OR EXISTS (
            SELECT 1 FROM user_data_access access
            WHERE access.user_id = ? AND access.owner_user_id = creator.owner_user_id
          )
        )
        AND creator.archived_at IS NULL
      ORDER BY
        CASE sample.workflow_stage
          WHEN 'archive_review' THEN 0
          WHEN 'bd_follow_up' THEN 1
          WHEN 'video_published' THEN 2
          WHEN 'received' THEN 3
          WHEN 'in_transit' THEN 4
          ELSE 5
        END,
        sample.status_updated_at ASC`,
  )
    .bind(user.id, user.id)
    .all()

  return json({ samples: results.results })
}

async function findSample(env, user, sampleId) {
  return env.DB.prepare(
    `${sampleSelect()}
      WHERE sample.id = ?
        AND creator.archived_at IS NULL
        AND (
          creator.owner_user_id = ?
          OR EXISTS (
            SELECT 1 FROM user_data_access access
            WHERE access.user_id = ?
              AND access.owner_user_id = creator.owner_user_id
              AND access.can_edit = 1
          )
        )`,
  )
    .bind(sampleId, user.id, user.id)
    .first()
}

async function createSample(request, env, user) {
  const parsed = await readJson(request)
  if (parsed.response) return parsed.response
  const body = parsed.body

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return error('Request body must be an object.')
  }

  const username = getUsernameFromValue(body.creatorUsername)
  if (!username) return error('creatorUsername is invalid.')

  const store = requiredText(body.store, 'store')
  if (store.response) return store.response
  if (!creatorStores.has(store.value)) return error('store is invalid.')

  const product = requiredText(body.product, 'product')
  if (product.response) return product.response
  const contactBdName = requiredText(body.contactBdName, 'contactBdName')
  if (contactBdName.response) return contactBdName.response
  const registeredAt = requiredDate(body.registeredAt, 'registeredAt')
  if (registeredAt.response) return registeredAt.response

  const category = optionalText(body.category) ?? (store.value === 'CRDC' ? '框类' : '厨房用品')
  if (!creatorCategories.has(category)) return error('category is invalid.')

  let creator = await env.DB.prepare(
    `SELECT
       creator.id,
       creator.owner_user_id AS ownerUserId,
       CASE
         WHEN creator.owner_user_id = ? THEN 1
         WHEN EXISTS (
           SELECT 1 FROM user_data_access access
           WHERE access.user_id = ?
             AND access.owner_user_id = creator.owner_user_id
             AND access.can_edit = 1
         ) THEN 1
         ELSE 0
       END AS canEdit
     FROM creators creator
     WHERE creator.platform = 'tiktok' AND creator.username = ?`,
  )
    .bind(user.id, user.id, username)
    .first()

  if (creator && creator.canEdit !== 1) {
    return error('Creator belongs to another workspace member.', 403)
  }

  const statements = []
  const creatorId = creator?.id ?? crypto.randomUUID()

  if (!creator) {
    const creatorName = optionalText(body.creatorName) ?? username
    const profileUrl = optionalText(body.creatorProfileUrl) ?? `https://www.tiktok.com/@${username}`
    statements.push(
      env.DB.prepare(
        `INSERT INTO creators (
          id, platform, username, name, profile_url, avatar_url, category, store,
          relationship_stage, owner_user_id
        ) VALUES (?, 'tiktok', ?, ?, ?, ?, ?, ?, 'prospect', ?)`,
      ).bind(
        creatorId,
        username,
        creatorName,
        profileUrl,
        optionalText(body.creatorAvatarUrl),
        category,
        store.value,
        user.id,
      ),
    )
  } else {
    const creatorName = optionalText(body.creatorName)
    const avatarUrl = optionalText(body.creatorAvatarUrl)
    const creatorUpdates = ['store = ?', 'category = ?', "updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"]
    const creatorValues = [store.value, category]
    if (creatorName) {
      creatorUpdates.unshift('name = ?')
      creatorValues.unshift(creatorName)
    }
    if (avatarUrl) {
      creatorUpdates.unshift('avatar_url = ?')
      creatorValues.unshift(avatarUrl)
    }
    statements.push(
      env.DB.prepare(`UPDATE creators SET ${creatorUpdates.join(', ')} WHERE id = ?`).bind(
        ...creatorValues,
        creatorId,
      ),
    )
  }

  const sampleId = crypto.randomUUID()
  const assistantId = await findWorkflowAssignee(env, 'assistant', user.id)
  const bdId = await findWorkflowAssignee(env, 'bd', user.id)
  const receiptTask = workflowTask({
    creatorId,
    sampleId,
    taskType: 'shipping',
    title: `助理：检查 ${username} 是否收货`,
    description: '合作已登记并进入物流，请核验物流状态；达人收货后记录收货日期。',
    assigneeId: assistantId,
    dueDate: dateAfter(registeredAt.value, 3),
    priority: 1,
  })
  const guideTask = workflowTask({
    creatorId,
    sampleId,
    taskType: 'contact',
    title: `BD：向 ${username} 发送拍摄指南`,
    description: `对接 BD：${contactBdName.value}。合作已登记，请及时发送产品拍摄指南。`,
    assigneeId: bdId,
    dueDate: registeredAt.value,
    priority: 1,
  })

  statements.push(
    env.DB.prepare(
      `INSERT INTO sample_shipments (
        id, creator_id, store, product, contact_bd_name, registered_at,
        notes, created_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      sampleId,
      creatorId,
      store.value,
      product.value,
      contactBdName.value,
      registeredAt.value,
      optionalText(body.notes),
      user.id,
    ),
    env.DB.prepare(
      `INSERT INTO sample_events (
        id, sample_id, event_type, occurred_at, note, created_by_user_id
      ) VALUES (?, ?, 'registered', ?, ?, ?)`,
    ).bind(
      crypto.randomUUID(),
      sampleId,
      registeredAt.value,
      optionalText(body.notes),
      user.id,
    ),
    env.DB.prepare(receiptTask.statement).bind(...receiptTask.values),
    env.DB.prepare(guideTask.statement).bind(...guideTask.values),
  )

  await env.DB.batch(statements)
  const sample = await findSample(env, user, sampleId)
  return json({ sample }, 201)
}

function canPerformWorkflowAction(user, role) {
  return user.role === 'lead' || user.role === role
}

async function addSampleEvent(env, sampleId, eventType, occurredAt, note, userId) {
  return env.DB.prepare(
    `INSERT INTO sample_events (
      id, sample_id, event_type, occurred_at, note, created_by_user_id
    ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).bind(crypto.randomUUID(), sampleId, eventType, occurredAt, note, userId)
}

async function performSampleAction(request, env, user, sampleId) {
  const parsed = await readJson(request)
  if (parsed.response) return parsed.response
  const body = parsed.body
  const action = optionalText(body?.action)
  const sample = await findSample(env, user, sampleId)
  if (!sample) return error('Sample record not found.', 404)

  const date = requiredDate(body?.date, 'date')
  if (date.response) return date.response
  const statements = []
  const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"

  if (action === 'mark_shipped') {
    if (!canPerformWorkflowAction(user, 'assistant')) return error('Only an assistant can update shipping status.', 403)
    if (!['registered', 'delivery_issue'].includes(sample.workflowStage)) return error('Sample cannot be marked as shipped from its current stage.', 409)

    const assistantId = await findWorkflowAssignee(env, 'assistant', user.id)
    const bdId = await findWorkflowAssignee(env, 'bd', user.id)
    const logisticsTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'shipping',
      title: `助理：核验 ${sample.creatorName} 的物流状态`,
      description: '发货后第 3 天检查物流是否正常。',
      assigneeId: assistantId,
      dueDate: dateAfter(date.value, 3),
    })
    const arrivalTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'contact',
      title: `BD：提醒 ${sample.creatorName} 预计到货`,
      description: `对接 BD：${sample.contactBdName}。发货后第 5 天提醒达人准备内容。`,
      assigneeId: bdId,
      dueDate: dateAfter(date.value, 5),
    })
    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET shipped_at = ?, workflow_stage = 'in_transit', status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(date.value, sampleId),
      await addSampleEvent(env, sampleId, 'shipped', date.value, null, user.id),
      env.DB.prepare(logisticsTask.statement).bind(...logisticsTask.values),
      env.DB.prepare(arrivalTask.statement).bind(...arrivalTask.values),
    )
  } else if (action === 'mark_delivery_issue') {
    if (!canPerformWorkflowAction(user, 'assistant')) return error('Only an assistant can report a delivery issue.', 403)
    if (!['registered', 'in_transit'].includes(sample.workflowStage)) return error('A delivery issue cannot be reported from the current stage.', 409)

    const leadId = await findWorkflowAssignee(env, 'lead', user.id)
    const decisionTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'review',
      title: `负责人：处理 ${sample.creatorName} 的物流异常`,
      description: `异常情况：${optionalText(body.note) ?? '未补充'}。请决定重新寄样或结束本次合作。`,
      assigneeId: leadId,
      dueDate: date.value,
      priority: 1,
    })
    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET workflow_stage = 'delivery_issue', notes = CASE
               WHEN ? IS NULL THEN notes
               WHEN notes IS NULL OR notes = '' THEN ?
               ELSE notes || '；物流异常：' || ?
             END,
             status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(optionalText(body.note), optionalText(body.note), optionalText(body.note), sampleId),
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'cancelled', updated_at = ${now}
         WHERE sample_id = ? AND task_type = 'shipping' AND status = 'open'`,
      ).bind(sampleId),
      await addSampleEvent(env, sampleId, 'delivery_issue', date.value, optionalText(body.note), user.id),
      env.DB.prepare(decisionTask.statement).bind(...decisionTask.values),
    )
  } else if (action === 'resend_sample') {
    if (user.role !== 'lead') return error('Only a lead can approve a replacement sample.', 403)
    if (sample.workflowStage !== 'delivery_issue') return error('A replacement sample is only available for a delivery issue.', 409)

    const assistantId = await findWorkflowAssignee(env, 'assistant', user.id)
    const bdId = await findWorkflowAssignee(env, 'bd', user.id)
    const logisticsTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'shipping',
      title: `助理：核验 ${sample.creatorName} 的重新寄样物流`,
      description: '负责人已决定重新寄样，请在 3 天后核验新包裹物流状态。',
      assigneeId: assistantId,
      dueDate: dateAfter(date.value, 3),
      priority: 1,
    })
    const notifyTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'contact',
      title: `BD：通知 ${sample.creatorName} 已重新寄样`,
      description: `对接 BD：${sample.contactBdName}。请告知达人新样品已经重新寄出。`,
      assigneeId: bdId,
      dueDate: date.value,
      priority: 1,
    })
    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET shipped_at = ?, workflow_stage = 'in_transit', notes = CASE
               WHEN ? IS NULL THEN notes
               WHEN notes IS NULL OR notes = '' THEN ?
               ELSE notes || '；重新寄样：' || ?
             END,
             status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(date.value, optionalText(body.note), optionalText(body.note), optionalText(body.note), sampleId),
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', completed_at = ${now}, updated_at = ${now}
         WHERE sample_id = ? AND task_type = 'review' AND status = 'open'`,
      ).bind(sampleId),
      await addSampleEvent(env, sampleId, 'shipped', date.value, optionalText(body.note) ?? '重新寄样', user.id),
      env.DB.prepare(logisticsTask.statement).bind(...logisticsTask.values),
      env.DB.prepare(notifyTask.statement).bind(...notifyTask.values),
    )
  } else if (action === 'mark_received') {
    if (!canPerformWorkflowAction(user, 'assistant')) return error('Only an assistant can update delivery status.', 403)
    if (!['registered', 'in_transit', 'delivery_issue'].includes(sample.workflowStage)) return error('Collaboration cannot be marked as received from its current stage.', 409)

    const bdId = await findWorkflowAssignee(env, 'bd', user.id)
    const assistantId = await findWorkflowAssignee(env, 'assistant', user.id)
    const shootingTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'contact',
      title: `BD：跟进 ${sample.creatorName} 的拍摄计划`,
      description: `对接 BD：${sample.contactBdName}。签收后第 3 天询问拍摄计划。`,
      assigneeId: bdId,
      dueDate: dateAfter(date.value, 3),
    })
    const videoCheckTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'publish',
      title: `助理：检查 ${sample.creatorName} 是否发布视频`,
      description: '签收后第 7 天在 TikTok Shop 核验视频状态。',
      assigneeId: assistantId,
      dueDate: dateAfter(date.value, 7),
    })
    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET received_at = ?, workflow_stage = 'received', status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(date.value, sampleId),
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', completed_at = ${now}, updated_at = ${now}
         WHERE sample_id = ? AND task_type = 'shipping' AND status = 'open'`,
      ).bind(sampleId),
      await addSampleEvent(env, sampleId, 'received', date.value, null, user.id),
      env.DB.prepare(shootingTask.statement).bind(...shootingTask.values),
      env.DB.prepare(videoCheckTask.statement).bind(...videoCheckTask.values),
    )
  } else if (action === 'mark_video_published') {
    if (!canPerformWorkflowAction(user, 'assistant')) return error('Only an assistant can update video status.', 403)
    if (sample.workflowStage !== 'received') return error('Video can only be recorded after receipt is confirmed.', 409)

    const videoCount = body.videoCount === undefined || body.videoCount === '' ? null : Number(body.videoCount)
    if (videoCount !== null && (!Number.isInteger(videoCount) || videoCount < 0)) {
      return error('videoCount must be a non-negative integer.')
    }
    const assistantId = await findWorkflowAssignee(env, 'assistant', user.id)
    const bdId = await findWorkflowAssignee(env, 'bd', user.id)
    const performanceTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'review',
      title: `助理：核验 ${sample.creatorName} 的首日出单表现`,
      description: '视频发布后第 1 天在 TikTok Shop 登记订单数、GMV 和统计周期。',
      assigneeId: assistantId,
      dueDate: dateAfter(date.value, 1),
      priority: 1,
    })
    const adCodeTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'contact',
      title: `BD：向 ${sample.creatorName} 索要广告码`,
      description: `对接 BD：${sample.contactBdName}。达人已发布视频，请及时索要广告码。`,
      assigneeId: bdId,
      dueDate: date.value,
      priority: 1,
    })
    const engagementTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'contact',
      title: `BD：为 ${sample.creatorName} 的视频点赞评论`,
      description: `对接 BD：${sample.contactBdName}。达人已发布视频，请完成点赞和评论互动。`,
      assigneeId: bdId,
      dueDate: date.value,
      priority: 1,
    })
    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET video_published_at = ?, video_count = ?, workflow_stage = 'video_published',
             status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(date.value, videoCount, sampleId),
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', completed_at = ${now}, updated_at = ${now}
         WHERE sample_id = ? AND task_type = 'publish' AND status = 'open'`,
      ).bind(sampleId),
      await addSampleEvent(env, sampleId, 'video_published', date.value, null, user.id),
      env.DB.prepare(performanceTask.statement).bind(...performanceTask.values),
      env.DB.prepare(adCodeTask.statement).bind(...adCodeTask.values),
      env.DB.prepare(engagementTask.statement).bind(...engagementTask.values),
    )
  } else if (action === 'record_snapshot') {
    if (!canPerformWorkflowAction(user, 'assistant')) return error('Only an assistant can record performance.', 403)
    if (!['video_published', 'bd_follow_up'].includes(sample.workflowStage)) return error('Performance can only be checked after video publication.', 409)

    const windowType = optionalText(body.windowType)
    if (!windowType || !snapshotWindows.has(windowType)) return error('windowType is invalid.')
    const orderCount = Number(body.orderCount)
    const gmv = Number(body.gmv)
    if (!Number.isInteger(orderCount) || orderCount < 0) return error('orderCount must be a non-negative integer.')
    if (!Number.isFinite(gmv) || gmv < 0) return error('gmv must be a non-negative number.')

    let periodStart = null
    let periodEnd = null
    if (windowType === 'custom') {
      const start = requiredDate(body.periodStart, 'periodStart')
      const end = requiredDate(body.periodEnd, 'periodEnd')
      if (start.response) return start.response
      if (end.response) return end.response
      if (start.value > end.value) return error('periodStart must be before periodEnd.')
      periodStart = start.value
      periodEnd = end.value
    }

    statements.push(
      env.DB.prepare(
        `INSERT INTO performance_snapshots (
          id, sample_id, creator_id, window_type, period_start, period_end,
          observed_at, order_count, gmv, note, checked_by_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        crypto.randomUUID(),
        sampleId,
        sample.creatorId,
        windowType,
        periodStart,
        periodEnd,
        date.value,
        orderCount,
        gmv,
        optionalText(body.note),
        user.id,
      ),
      await addSampleEvent(
        env,
        sampleId,
        'performance_checked',
        date.value,
        `${windowType}: ${orderCount} orders, ${gmv} GMV`,
        user.id,
      ),
    )

    const bdId = await findWorkflowAssignee(env, 'bd', user.id)
    const leadId = await findWorkflowAssignee(env, 'lead', user.id)
    const congratulationsTask = workflowTask({
        creatorId: sample.creatorId,
        sampleId,
        taskType: 'follow_up',
        title: `BD：向 ${sample.creatorName} 反馈核验结果`,
        description: `对接 BD：${sample.contactBdName}。助理已完成核验（${orderCount} 单，GMV ${gmv}），请根据结果祝贺或友好反馈。`,
        assigneeId: bdId,
        dueDate: date.value,
        priority: 1,
    })
    const whatsappTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'follow_up',
      title: `BD：向 ${sample.creatorName} 索要 WhatsApp`,
      description: `对接 BD：${sample.contactBdName}。本次出单核验已完成，请尝试建立 WhatsApp 长期联系。`,
      assigneeId: bdId,
      dueDate: date.value,
      priority: 1,
    })
    const nextStage = sample.archiveStatus === 'approved' ? 'closed' : 'archive_review'
    statements.push(
        env.DB.prepare(
          `UPDATE sample_shipments
           SET workflow_stage = ?, status_updated_at = ${now}, updated_at = ${now}
           WHERE id = ?`,
        ).bind(nextStage, sampleId),
        env.DB.prepare(
          `UPDATE creators
           SET relationship_stage = 'first_collab', updated_at = ${now}
           WHERE id = ? AND relationship_stage = 'prospect'`,
        ).bind(sample.creatorId),
        env.DB.prepare(congratulationsTask.statement).bind(...congratulationsTask.values),
        env.DB.prepare(whatsappTask.statement).bind(...whatsappTask.values),
    )

    if (nextStage === 'archive_review') {
      const reviewTask = workflowTask({
        creatorId: sample.creatorId,
        sampleId,
        taskType: 'review',
        title: `负责人：确认 ${sample.creatorName} 是否进入达人库`,
        description: `本次合作已核验 ${orderCount} 单、GMV ${gmv}，请结合沟通与带货效果评估。`,
        assigneeId: leadId,
        dueDate: date.value,
        priority: 1,
      })
      statements.push(
        env.DB.prepare(
          `UPDATE creators SET archive_status = 'pending_review', updated_at = ${now} WHERE id = ?`,
        ).bind(sample.creatorId),
        await addSampleEvent(env, sampleId, 'archive_requested', date.value, null, user.id),
        env.DB.prepare(reviewTask.statement).bind(...reviewTask.values),
      )
    }
  } else if (action === 'complete_bd_follow_up') {
    if (!canPerformWorkflowAction(user, 'bd')) return error('Only a BD can submit archive review.', 403)
    if (sample.workflowStage !== 'bd_follow_up') return error('BD follow-up is not pending for this sample.', 409)

    const positivePerformance = await env.DB.prepare(
      'SELECT id FROM performance_snapshots WHERE sample_id = ? AND order_count > 0 LIMIT 1',
    )
      .bind(sampleId)
      .first()
    if (!positivePerformance) return error('A positive performance snapshot is required before archive review.', 409)

    const leadId = await findWorkflowAssignee(env, 'lead', user.id)
    const reviewTask = workflowTask({
      creatorId: sample.creatorId,
      sampleId,
      taskType: 'review',
      title: `负责人：确认 ${sample.creatorName} 是否进入达人库`,
      description: `对接 BD：${sample.contactBdName} 已完成跟进，达人已核验出单。`,
      assigneeId: leadId,
      dueDate: date.value,
      priority: 1,
    })
    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET workflow_stage = 'archive_review', status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(sampleId),
      env.DB.prepare(
        `UPDATE creators
         SET archive_status = 'pending_review', updated_at = ${now}
         WHERE id = ?`,
      ).bind(sample.creatorId),
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', completed_at = ${now}, updated_at = ${now}
         WHERE sample_id = ? AND task_type = 'follow_up' AND status = 'open'`,
      ).bind(sampleId),
      await addSampleEvent(env, sampleId, 'bd_follow_up_completed', date.value, null, user.id),
      await addSampleEvent(env, sampleId, 'archive_requested', date.value, null, user.id),
      env.DB.prepare(reviewTask.statement).bind(...reviewTask.values),
    )
  } else if (action === 'approve_archive') {
    if (user.role !== 'lead') return error('Only a lead can approve archive entry.', 403)
    if (sample.workflowStage !== 'archive_review') return error('Archive review is not pending for this sample.', 409)

    const level = optionalText(body.level)
    if (!level || !creatorLevels.has(level)) return error('level is invalid.')
    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET workflow_stage = 'archived', status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(sampleId),
      env.DB.prepare(
        `UPDATE creators
          SET archive_status = 'approved', relationship_stage = 'ongoing', level = ?,
              archive_confirmed_at = ?, archive_confirmed_by_user_id = ?, updated_at = ${now}
          WHERE id = ?`,
      ).bind(level, date.value, user.id, sample.creatorId),
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', completed_at = ${now}, updated_at = ${now}
         WHERE sample_id = ? AND task_type = 'review' AND status = 'open'`,
      ).bind(sampleId),
      await addSampleEvent(env, sampleId, 'archive_approved', date.value, null, user.id),
    )
  } else if (action === 'close_collaboration') {
    if (user.role !== 'lead') return error('Only a lead can close a collaboration review.', 403)
    if (!['archive_review', 'delivery_issue'].includes(sample.workflowStage)) return error('This collaboration cannot be closed from its current stage.', 409)

    statements.push(
      env.DB.prepare(
        `UPDATE sample_shipments
         SET workflow_stage = 'closed', status_updated_at = ${now}, updated_at = ${now}
         WHERE id = ?`,
      ).bind(sampleId),
      env.DB.prepare(
        `UPDATE creators
         SET archive_status = 'not_eligible', updated_at = ${now}
         WHERE id = ? AND archive_status <> 'approved'`,
      ).bind(sample.creatorId),
      env.DB.prepare(
        `UPDATE tasks
         SET status = 'completed', completed_at = ${now}, updated_at = ${now}
         WHERE sample_id = ? AND status = 'open'`,
      ).bind(sampleId),
      await addSampleEvent(env, sampleId, 'archive_declined', date.value, optionalText(body.note) ?? '本次合作结束', user.id),
    )
  } else {
    return error('action is invalid.')
  }

  await env.DB.batch(statements)
  const updatedSample = await findSample(env, user, sampleId)
  return json({ sample: updatedSample })
}

async function listTodayTasks(env, user) {
  const tomorrow = new Date()
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  tomorrow.setUTCHours(0, 0, 0, 0)

  const results = await env.DB.prepare(
    `SELECT
       task.id,
       task.title,
       task.description,
       task.due_at AS dueAt,
       task.priority,
       creator.id AS creatorId,
       creator.name AS creatorName,
       creator.level AS creatorLevel,
       creator.relationship_stage AS relationshipStage,
       assignee.name AS ownerName
     FROM tasks task
     JOIN creators creator ON creator.id = task.creator_id
     JOIN users assignee ON assignee.id = task.assigned_to_user_id
     WHERE task.assigned_to_user_id = ?
       AND task.status = 'open'
       AND task.due_at < ?
       AND creator.archived_at IS NULL
     ORDER BY task.priority ASC, task.due_at ASC`,
  )
    .bind(user.id, tomorrow.toISOString())
    .all()

  return json({ tasks: results.results })
}

async function completeTask(env, user, taskId) {
  const result = await env.DB.prepare(
    `UPDATE tasks
     SET status = 'completed',
         completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ? AND assigned_to_user_id = ? AND status = 'open'`,
  )
    .bind(taskId, user.id)
    .run()

  return result.meta.changes === 0
    ? error('Task not found.', 404)
    : new Response(null, { status: 204 })
}

async function handleApi(request, env, url) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 })

  const authenticated = await requireCurrentUser(request, env)
  if (authenticated.response) return authenticated.response

  const { user } = authenticated
  const creatorMatch = url.pathname.match(/^\/api\/creators\/([^/]+)$/)
  const sampleMatch = url.pathname.match(/^\/api\/samples\/([^/]+)\/actions$/)
  const taskMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)\/complete$/)

  if (url.pathname === '/api/creators') {
    if (request.method === 'GET') return listCreators(env, user)
    if (request.method === 'POST') return createCreator(request, env, user)
  }

  if (creatorMatch) {
    const creatorId = decodeURIComponent(creatorMatch[1])
    if (request.method === 'GET') return getCreator(env, user, creatorId)
    if (request.method === 'PATCH') return updateCreator(request, env, user, creatorId)
    if (request.method === 'DELETE') return archiveCreator(env, user, creatorId)
  }

  if (url.pathname === '/api/samples') {
    if (request.method === 'GET') return listSamples(env, user)
    if (request.method === 'POST') return createSample(request, env, user)
  }

  if (sampleMatch && request.method === 'POST') {
    return performSampleAction(request, env, user, decodeURIComponent(sampleMatch[1]))
  }

  if (url.pathname === '/api/tasks/today' && request.method === 'GET') {
    return listTodayTasks(env, user)
  }

  if (taskMatch && request.method === 'POST') {
    return completeTask(env, user, decodeURIComponent(taskMatch[1]))
  }

  return error('Route not found.', 404)
}

async function withAbsoluteSocialImage(response, requestUrl) {
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes(HTML_CONTENT_TYPE)) {
    return response
  }

  const origin = new URL(requestUrl).origin
  const html = await response.text()
  const headers = new Headers(response.headers)
  headers.delete('content-length')

  return new Response(
    html.replaceAll('content="/og.png"', `content="${origin}/og.png"`),
    {
      status: response.status,
      statusText: response.statusText,
      headers,
    },
  )
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    try {
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(request, env, url)
      }

      let response = await env.ASSETS.fetch(request)
      const isPageRequest =
        request.method === 'GET' && !url.pathname.split('/').pop()?.includes('.')

      if (response.status === 404 && isPageRequest) {
        const indexUrl = new URL('/index.html', request.url)
        response = await env.ASSETS.fetch(new Request(indexUrl, request))
      }

      return withAbsoluteSocialImage(response, request.url)
    } catch (caughtError) {
      console.error(caughtError)
      return error('Unexpected server error.', 500)
    }
  },
}
