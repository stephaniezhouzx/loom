import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  creators,
  type Creator,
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

type AddCreatorForm = {
  tiktokUrl: string
  name: string
  category: CreatorCategory | ''
  followReason: FollowReason | ''
  followReasonDetail: string
  notes: string
}

const emptyAddCreatorForm: AddCreatorForm = {
  tiktokUrl: '',
  name: '',
  category: '',
  followReason: '',
  followReasonDetail: '',
  notes: '',
}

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
  const [creatorRecords, setCreatorRecords] = useState<Creator[]>(creators)
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState<'全部' | CreatorLevel>('全部')
  const [stage, setStage] = useState<CollaborationStage | null>(null)
  const [category, setCategory] = useState<CreatorCategory | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [addCreatorOpen, setAddCreatorOpen] = useState(false)
  const [addCreatorForm, setAddCreatorForm] =
    useState<AddCreatorForm>(emptyAddCreatorForm)
  const [addCreatorError, setAddCreatorError] = useState('')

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

  const closeAddCreator = () => {
    setAddCreatorOpen(false)
    setAddCreatorForm(emptyAddCreatorForm)
    setAddCreatorError('')
  }

  const updateAddCreatorField = <Field extends keyof AddCreatorForm>(
    field: Field,
    value: AddCreatorForm[Field],
  ) => {
    setAddCreatorForm((current) => ({ ...current, [field]: value }))
    setAddCreatorError('')
  }

  const handleAddCreator = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const tiktokUrl = addCreatorForm.tiktokUrl.trim()
    const name = addCreatorForm.name.trim()

    if (
      !tiktokUrl ||
      !name ||
      !addCreatorForm.category ||
      !addCreatorForm.followReason
    ) {
      setAddCreatorError('请完成所有必填项')
      return
    }

    const normalizedUrl = normalizeProfileUrl(tiktokUrl)
    const duplicateCreator = creatorRecords.some(
      (creator) => normalizeProfileUrl(creator.tiktokUrl) === normalizedUrl,
    )

    if (duplicateCreator) {
      setAddCreatorError('该达人已存在于达人库')
      return
    }

    const now = new Date().toISOString()
    const creatorId = `${name
      .toLocaleLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now()}`

    const newCreator: Creator = {
      id: creatorId,
      name,
      level: null,
      stage: '待合作',
      category: addCreatorForm.category,
      collaborations: 0,
      gmv: null,
      tiktokUrl,
      followReason: addCreatorForm.followReason,
      followReasonDetail: addCreatorForm.followReasonDetail.trim() || undefined,
      notes: addCreatorForm.notes.trim() || undefined,
      joinedAt: now,
      addedBy: 'Stephanie',
      isSessionAdded: true,
      lastActiveAt: now,
    }

    setCreatorRecords((current) => [...current, newCreator])
    closeAddCreator()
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
              onClick={() => setAddCreatorOpen(true)}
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
                        {creator.isSessionAdded ? (
                          <span>{creator.name}</span>
                        ) : (
                          <Link
                            to={`/creator/${creator.id}`}
                            state={{ from: '/creators' }}
                          >
                            {creator.name}
                          </Link>
                        )}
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
                    <span>{creator.isSessionAdded ? '加入时间' : '最近活动'}</span>
                    <time dateTime={creator.lastActiveAt}>
                      {activityFormatter.format(new Date(creator.lastActiveAt))}
                    </time>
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

      {addCreatorOpen && (
        <div
          className="creator-dialog-backdrop"
          role="presentation"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              closeAddCreator()
            }
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeAddCreator()
            }
          }}
        >
          <section
            className="creator-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-creator-title"
          >
            <header className="creator-dialog__header">
              <div>
                <p>达人关系档案</p>
                <h2 id="add-creator-title">添加达人</h2>
                <span>先记录值得关注的人，合作发生后再建立等级。</span>
              </div>
              <button
                type="button"
                className="creator-dialog__close"
                aria-label="关闭添加达人"
                onClick={closeAddCreator}
              >
                ×
              </button>
            </header>

            <form className="creator-form" onSubmit={handleAddCreator}>
              <label className="creator-field">
                <span>TikTok 主页链接 *</span>
                <input
                  type="url"
                  required
                  autoFocus
                  value={addCreatorForm.tiktokUrl}
                  onChange={(event) =>
                    updateAddCreatorField('tiktokUrl', event.target.value)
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
                    value={addCreatorForm.name}
                    onChange={(event) =>
                      updateAddCreatorField('name', event.target.value)
                    }
                    placeholder="输入达人昵称"
                  />
                </label>

                <label className="creator-field">
                  <span>类目 *</span>
                  <select
                    required
                    value={addCreatorForm.category}
                    onChange={(event) =>
                      updateAddCreatorField(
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

              <fieldset className="creator-reasons">
                <legend>为什么关注她？ *</legend>
                <div className="creator-reasons__options">
                  {followReasons.map((reason) => (
                    <label key={reason}>
                      <input
                        type="radio"
                        name="follow-reason"
                        required
                        checked={addCreatorForm.followReason === reason}
                        onChange={() =>
                          updateAddCreatorField('followReason', reason)
                        }
                      />
                      <span>{reason}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {addCreatorForm.followReason === '其他' && (
                <label className="creator-field creator-field--detail">
                  <span>简单说明</span>
                  <input
                    type="text"
                    value={addCreatorForm.followReasonDetail}
                    onChange={(event) =>
                      updateAddCreatorField(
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
                  value={addCreatorForm.notes}
                  onChange={(event) =>
                    updateAddCreatorField('notes', event.target.value)
                  }
                  placeholder="记录初步印象或后续关注点"
                ></textarea>
              </label>

              <div className="creator-form__system-note">
                <span>加入后自动设置</span>
                <p>待合作 · 未评级 · 0 次合作 · GMV —</p>
              </div>

              <footer className="creator-form__footer">
                <p role="alert">{addCreatorError}</p>
                <div>
                  <button type="button" onClick={closeAddCreator}>
                    取消
                  </button>
                  <button type="submit">加入达人库</button>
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
