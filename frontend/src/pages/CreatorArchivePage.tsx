import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  createCreator,
  removeCreator,
  updateCreator,
  useCreators,
} from '../lib/creatorStore.ts'
import {
  type CollaborationStage,
  type CreatorCategory,
  type CreatorLevel,
  type FollowReason,
} from '../data/creators.ts'
import './CreatorArchivePage.css'

const levels: Array<'全部' | CreatorLevel> = ['全部', 'S', 'A', 'B', 'C']
const stages: CollaborationStage[] = ['待合作', '初次合作', '持续合作']
const categories: CreatorCategory[] = ['CRDC', '厨具', '其他']
const followReasons: FollowReason[] = [
  '内容质量好',
  '同类产品出单好',
  '两者都有',
  '其他',
]

const levelPriority: Record<CreatorLevel, number> = {
  S: 0,
  A: 1,
  B: 2,
  C: 3,
}

type CreatorFormState = {
  tiktokUrl: string
  name: string
  category: CreatorCategory | ''
  followReason: FollowReason | ''
  followReasonDetail: string
  notes: string
  stage: CollaborationStage
  level: CreatorLevel | ''
}

const emptyCreatorForm: CreatorFormState = {
  tiktokUrl: '',
  name: '',
  category: '',
  followReason: '',
  followReasonDetail: '',
  notes: '',
  stage: '待合作',
  level: '',
}

type DialogState = { mode: 'create' } | { mode: 'edit'; id: string } | null

function normalizeProfileUrl(value: string) {
  const trimmedValue = value.trim()

  try {
    const url = new URL(trimmedValue)
    const hostname = url.hostname.toLocaleLowerCase().replace(/^www\./, '')
    const pathname = url.pathname.replace(/\/+$/, '').toLocaleLowerCase()

    return `${hostname}${pathname}`
  } catch {
    return trimmedValue.replace(/\/+$/, '').toLocaleLowerCase()
  }
}

const currencyFormatter = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0,
})

const activityFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function CreatorArchivePage() {
  const creatorRecords = useCreators()
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState<'全部' | CreatorLevel>('全部')
  const [stage, setStage] = useState<CollaborationStage | null>(null)
  const [category, setCategory] = useState<CreatorCategory | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [creatorForm, setCreatorForm] =
    useState<CreatorFormState>(emptyCreatorForm)
  const [creatorFormError, setCreatorFormError] = useState('')
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)

  const visibleCreators = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()

    return creatorRecords
      .filter((creator) => {
        const matchesQuery =
          normalizedQuery.length === 0 ||
          creator.name.toLocaleLowerCase().includes(normalizedQuery)
        const matchesLevel = level === '全部' || creator.level === level
        const matchesStage = stage === null || creator.stage === stage
        const matchesCategory = category === null || creator.category === category

        return matchesQuery && matchesLevel && matchesStage && matchesCategory
      })
      .sort((left, right) => {
        const leftPriority =
          left.level === null ? Number.MAX_SAFE_INTEGER : levelPriority[left.level]
        const rightPriority =
          right.level === null
            ? Number.MAX_SAFE_INTEGER
            : levelPriority[right.level]
        const levelDifference = leftPriority - rightPriority

        if (levelDifference !== 0) {
          return levelDifference
        }

        return (
          new Date(right.lastActiveAt).getTime() -
          new Date(left.lastActiveAt).getTime()
        )
      })
  }, [category, creatorRecords, level, query, stage])

  const activeFilterCount =
    Number(level !== '全部') + Number(stage !== null) + Number(category !== null)

  const isEditing = dialog?.mode === 'edit'

  const openCreateDialog = () => {
    setCreatorForm(emptyCreatorForm)
    setCreatorFormError('')
    setDialog({ mode: 'create' })
  }

  const openEditDialog = (id: string) => {
    const record = creatorRecords.find((creator) => creator.id === id)

    if (!record) {
      return
    }

    setCreatorForm({
      tiktokUrl: record.tiktokUrl,
      name: record.name,
      category: record.category,
      followReason: record.followReason ?? '',
      followReasonDetail: record.followReasonDetail ?? '',
      notes: record.notes ?? '',
      stage: record.stage,
      level: record.level ?? '',
    })
    setCreatorFormError('')
    setPendingDeleteId(null)
    setDialog({ mode: 'edit', id })
  }

  const closeCreatorDialog = () => {
    setDialog(null)
    setCreatorForm(emptyCreatorForm)
    setCreatorFormError('')
  }

  const updateCreatorField = <Field extends keyof CreatorFormState>(
    field: Field,
    value: CreatorFormState[Field],
  ) => {
    setCreatorForm((current) => ({ ...current, [field]: value }))
    setCreatorFormError('')
  }

  const handleSubmitCreator = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (dialog === null) {
      return
    }

    const tiktokUrl = creatorForm.tiktokUrl.trim()
    const name = creatorForm.name.trim()

    if (!tiktokUrl || !name || !creatorForm.category || !creatorForm.followReason) {
      setCreatorFormError('请完成所有必填项')
      return
    }

    const normalizedUrl = normalizeProfileUrl(tiktokUrl)
    const duplicateCreator = creatorRecords.some(
      (creator) =>
        creator.id !== (dialog.mode === 'edit' ? dialog.id : '') &&
        normalizeProfileUrl(creator.tiktokUrl) === normalizedUrl,
    )

    if (duplicateCreator) {
      setCreatorFormError('该达人已存在于达人库')
      return
    }

    const draft = {
      name,
      tiktokUrl,
      category: creatorForm.category,
      followReason: creatorForm.followReason,
      followReasonDetail: creatorForm.followReasonDetail.trim() || undefined,
      notes: creatorForm.notes.trim() || undefined,
    }

    if (dialog.mode === 'edit') {
      try {
        await updateCreator(dialog.id, {
          ...draft,
          stage: creatorForm.stage,
          level: creatorForm.level || null,
        })
      } catch {
        setCreatorFormError('暂时无法保存，请稍后再试')
        return
      }
    } else {
      try {
        await createCreator(draft)
      } catch {
        setCreatorFormError('暂时无法添加达人，请稍后再试')
        return
      }
    }

    closeCreatorDialog()
  }

  const handleRemoveCreator = async (id: string) => {
    try {
      await removeCreator(id)
      setPendingDeleteId(null)
    } catch {
      setCreatorFormError('暂时无法删除达人，请稍后再试')
    }
  }

  return (
    <main className="archive-page">
      <section className="archive-shell">
        <header className="archive-header">
          <div className="archive-heading">
            <p>长期达人关系</p>
            <h1>达人库</h1>
            <span>沉淀每一段值得长期经营的达人关系。</span>
          </div>

          <div className="archive-toolbar">
            <label className="archive-search">
              <span className="archive-search__icon" aria-hidden="true"></span>
              <span className="archive-search__label">搜索达人</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="输入达人昵称"
              />
            </label>

            <button
              type="button"
              className={`archive-filter-trigger ${
                filtersOpen ? 'archive-filter-trigger--active' : ''
              }`}
              aria-expanded={filtersOpen}
              aria-controls="creator-filters"
              onClick={() => setFiltersOpen((isOpen) => !isOpen)}
            >
              <span>筛选</span>
              {activeFilterCount > 0 && (
                <span className="archive-filter-trigger__count">
                  {activeFilterCount}
                </span>
              )}
              <span className="archive-filter-trigger__chevron" aria-hidden="true">
                {filtersOpen ? '−' : '+'}
              </span>
            </button>

            <button
              type="button"
              className="archive-add-trigger"
              onClick={openCreateDialog}
            >
              <span aria-hidden="true">＋</span>
              添加达人
            </button>
          </div>
        </header>

        {filtersOpen && (
          <section className="archive-filters" id="creator-filters" aria-label="达人筛选">
            <div className="archive-filter-group">
              <p>达人等级</p>
              <div className="archive-filter-options">
                {levels.map((option) => (
                  <button
                    type="button"
                    key={option}
                    className={level === option ? 'is-selected' : ''}
                    aria-pressed={level === option}
                    onClick={() => setLevel(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="archive-filter-group">
              <p>合作阶段</p>
              <div className="archive-filter-options">
                {stages.map((option) => (
                  <button
                    type="button"
                    key={option}
                    className={stage === option ? 'is-selected' : ''}
                    aria-pressed={stage === option}
                    onClick={() =>
                      setStage((current) => (current === option ? null : option))
                    }
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="archive-filter-group">
              <p>类目</p>
              <div className="archive-filter-options">
                {categories.map((option) => (
                  <button
                    type="button"
                    key={option}
                    className={category === option ? 'is-selected' : ''}
                    aria-pressed={category === option}
                    onClick={() =>
                      setCategory((current) => (current === option ? null : option))
                    }
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="archive-collection">
          <div className="archive-collection__heading">
            <div>
              <p>关系档案</p>
              <h2>达人关系资产</h2>
            </div>
            <div className="archive-collection__meta">
              <span>{visibleCreators.length} 位达人</span>
              <span>等级优先 · 最近活动</span>
            </div>
          </div>

          {visibleCreators.length > 0 ? (
            <div className="creator-list">
              {visibleCreators.map((creator) => (
                <article className="archive-card" key={creator.id}>
                  <div className="archive-card__identity">
                    <div
                      className={`archive-card__avatar archive-card__avatar--${
                        creator.level?.toLocaleLowerCase() ?? 'unrated'
                      }`}
                      aria-hidden="true"
                    >
                      {creator.name
                        .split(' ')
                        .map((part) => part.slice(0, 1))
                        .join('')
                        .slice(0, 2)}
                    </div>
                    <div>
                      <div className="archive-card__name-row">
                        <Link
                          to={`/creator/${creator.id}`}
                          state={{ from: '/creators' }}
                        >
                          {creator.name}
                        </Link>
                        {creator.level && (
                          <span
                            className={`archive-card__level archive-card__level--${creator.level.toLocaleLowerCase()}`}
                          >
                            {creator.level}
                          </span>
                        )}
                      </div>
                      <span className="archive-card__stage">{creator.stage}</span>
                    </div>
                  </div>

                  <dl className="archive-card__metrics">
                    <div>
                      <dt>合作次数</dt>
                      <dd>{creator.collaborations} 次</dd>
                    </div>
                    <div>
                      <dt>累计 GMV</dt>
                      <dd>
                        {creator.gmv === null
                          ? '—'
                          : currencyFormatter.format(creator.gmv)}
                      </dd>
                    </div>
                  </dl>

                  <div className="archive-card__activity">
                    <span>最近活动</span>
                    <time dateTime={creator.lastActiveAt}>
                      {activityFormatter.format(new Date(creator.lastActiveAt))}
                    </time>
                  </div>

                  <div className="archive-card__actions">
                    {pendingDeleteId === creator.id ? (
                      <>
                        <button
                          type="button"
                          className="archive-card__action archive-card__action--danger"
                          onClick={() => void handleRemoveCreator(creator.id)}
                        >
                          确认移除
                        </button>
                        <button
                          type="button"
                          className="archive-card__action"
                          onClick={() => setPendingDeleteId(null)}
                        >
                          取消
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="archive-card__action"
                          aria-label={`编辑 ${creator.name}`}
                          onClick={() => openEditDialog(creator.id)}
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          className="archive-card__action"
                          aria-label={`移除 ${creator.name}`}
                          onClick={() => setPendingDeleteId(creator.id)}
                        >
                          移除
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="archive-empty">
              <p>未找到匹配达人</p>
              <h3>暂时没有符合条件的达人</h3>
              <span>调整搜索词，或再次点击已选阶段与类目以取消筛选。</span>
            </div>
          )}
        </section>
      </section>

      {dialog !== null && (
        <div
          className="creator-dialog-backdrop"
          role="presentation"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              closeCreatorDialog()
            }
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreatorDialog()
            }
          }}
        >
          <section
            className="creator-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-dialog-title"
          >
            <header className="creator-dialog__header">
              <div>
                <p>达人关系档案</p>
                <h2 id="creator-dialog-title">
                  {isEditing ? '编辑达人' : '添加达人'}
                </h2>
                <span>
                  {isEditing
                    ? '关系推进后，更新阶段与等级。'
                    : '先记录值得关注的人，合作发生后再建立等级。'}
                </span>
              </div>
              <button
                type="button"
                className="creator-dialog__close"
                aria-label={isEditing ? '关闭编辑达人' : '关闭添加达人'}
                onClick={closeCreatorDialog}
              >
                ×
              </button>
            </header>

            <form className="creator-form" onSubmit={handleSubmitCreator}>
              <label className="creator-field">
                <span>TikTok 主页链接 *</span>
                <input
                  type="url"
                  required
                  autoFocus
                  value={creatorForm.tiktokUrl}
                  onChange={(event) =>
                    updateCreatorField('tiktokUrl', event.target.value)
                  }
                  placeholder="https://www.tiktok.com/@creator"
                />
              </label>

              <div className="creator-form__row">
                <label className="creator-field">
                  <span>达人昵称 *</span>
                  <input
                    type="text"
                    required
                    value={creatorForm.name}
                    onChange={(event) =>
                      updateCreatorField('name', event.target.value)
                    }
                    placeholder="输入达人昵称"
                  />
                </label>

                <label className="creator-field">
                  <span>类目 *</span>
                  <select
                    required
                    value={creatorForm.category}
                    onChange={(event) =>
                      updateCreatorField(
                        'category',
                        event.target.value as CreatorCategory | '',
                      )
                    }
                  >
                    <option value="">选择类目</option>
                    {categories.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {isEditing && (
                <div className="creator-form__row">
                  <label className="creator-field">
                    <span>合作阶段</span>
                    <select
                      value={creatorForm.stage}
                      onChange={(event) =>
                        updateCreatorField(
                          'stage',
                          event.target.value as CollaborationStage,
                        )
                      }
                    >
                      {stages.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="creator-field">
                    <span>达人等级</span>
                    <select
                      value={creatorForm.level}
                      disabled={creatorForm.stage === '待合作'}
                      onChange={(event) =>
                        updateCreatorField(
                          'level',
                          event.target.value as CreatorLevel | '',
                        )
                      }
                    >
                      <option value="">未评级</option>
                      {levels
                        .filter((option) => option !== '全部')
                        .map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              )}

              <fieldset className="creator-reasons">
                <legend>为什么关注她？ *</legend>
                <div className="creator-reasons__options">
                  {followReasons.map((reason) => (
                    <label key={reason}>
                      <input
                        type="radio"
                        name="follow-reason"
                        required
                        checked={creatorForm.followReason === reason}
                        onChange={() =>
                          updateCreatorField('followReason', reason)
                        }
                      />
                      <span>{reason}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {creatorForm.followReason === '其他' && (
                <label className="creator-field creator-field--detail">
                  <span>简单说明</span>
                  <input
                    type="text"
                    value={creatorForm.followReasonDetail}
                    onChange={(event) =>
                      updateCreatorField(
                        'followReasonDetail',
                        event.target.value,
                      )
                    }
                    placeholder="补充关注原因"
                  />
                </label>
              )}

              <label className="creator-field">
                <span>备注（选填）</span>
                <textarea
                  rows={3}
                  value={creatorForm.notes}
                  onChange={(event) =>
                    updateCreatorField('notes', event.target.value)
                  }
                  placeholder="记录初步印象或后续关注点"
                ></textarea>
              </label>

              {!isEditing && (
                <div className="creator-form__system-note">
                  <span>加入后自动设置</span>
                  <p>待合作 · 未评级 · 0 次合作 · GMV —</p>
                </div>
              )}

              {isEditing && creatorForm.stage === '待合作' && (
                <div className="creator-form__system-note">
                  <span>待合作达人不评级</span>
                  <p>产生真实合作数据后，才根据商业表现建立等级。</p>
                </div>
              )}

              <footer className="creator-form__footer">
                <p role="alert">{creatorFormError}</p>
                <div>
                  <button type="button" onClick={closeCreatorDialog}>
                    取消
                  </button>
                  <button type="submit">
                    {isEditing ? '保存修改' : '加入达人库'}
                  </button>
                </div>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default CreatorArchivePage
