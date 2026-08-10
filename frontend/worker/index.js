import { createRemoteJWKSet, jwtVerify } from 'jose'

const HTML_CONTENT_TYPE = 'text/html'

const relationshipStages = new Set(['prospect', 'first_collab', 'ongoing'])
const creatorLevels = new Set(['S', 'A', 'B', 'C'])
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
      'SELECT id, name FROM users WHERE id = ? AND is_active = 1',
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
      'SELECT id, name FROM users WHERE email = ? AND is_active = 1',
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

  const categoryResult = addText('category', 'category', !allowPartial)
  if (categoryResult?.response) return categoryResult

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
      c.category,
      c.relationship_stage AS relationshipStage,
      c.level,
      c.follow_reason AS followReason,
      c.follow_reason_detail AS followReasonDetail,
      c.notes,
      c.created_at AS createdAt,
      c.updated_at AS updatedAt,
      u.name AS ownerName,
      COUNT(collaboration.id) AS collaborationCount
    FROM creators c
    JOIN users u ON u.id = c.owner_user_id
    LEFT JOIN collaborations collaboration ON collaboration.creator_id = c.id
  `
}

async function listCreators(env, user) {
  const results = await env.DB.prepare(
    `${creatorSelect()}
      WHERE c.owner_user_id = ? AND c.archived_at IS NULL
      GROUP BY c.id
      ORDER BY c.updated_at DESC`,
  )
    .bind(user.id)
    .all()

  return json({ creators: results.results })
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
       WHERE id = ? AND owner_user_id = ? AND archived_at IS NULL`,
    )
      .bind(...validation.values, creatorId, user.id)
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
      WHERE c.id = ? AND c.owner_user_id = ?
      GROUP BY c.id`,
  )
    .bind(creatorId, user.id)
    .first()

  return json({ creator })
}

async function archiveCreator(env, user, creatorId) {
  const result = await env.DB.prepare(
    `UPDATE creators
     SET archived_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ? AND owner_user_id = ? AND archived_at IS NULL`,
  )
    .bind(creatorId, user.id)
    .run()

  return result.meta.changes === 0
    ? error('Creator not found.', 404)
    : new Response(null, { status: 204 })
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
  const taskMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)\/complete$/)

  if (url.pathname === '/api/creators') {
    if (request.method === 'GET') return listCreators(env, user)
    if (request.method === 'POST') return createCreator(request, env, user)
  }

  if (creatorMatch) {
    const creatorId = decodeURIComponent(creatorMatch[1])
    if (request.method === 'PATCH') return updateCreator(request, env, user, creatorId)
    if (request.method === 'DELETE') return archiveCreator(env, user, creatorId)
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
