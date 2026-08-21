import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import ExportButton from '../components/ExportButton.tsx'
import ListPagination from '../components/ListPagination.tsx'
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
  type CreatorStore,
  type FollowReason,
} from '../data/creators.ts'
import { exportCsv } from '../lib/csvExport.ts'
import './CreatorArchivePage.css'

const levels: Array<'全部' | CreatorLevel> = ['全部', 'S', 'A', 'B', 'C']
const stages: CollaborationStage[] = ['待合作', '初次合作', '持续合作']
const categories: CreatorCategory[] = ['框类', '厨房用品']
const stores: CreatorStore[] = ['CRDC', 'FINE', 'NORA']
const followReasons: FollowReason[] = [
  '内容质量好',
  '同类产品出单好',
  '两者都有',
  '其他',
]

const creatorsPerPage = 50

const snapshotWindowLabels = {
  '7d': '近 7 天',
  '30d': '近 30 天',
  custom: '自定义周期',
}

const levelPriority: Record<CreatorLevel, number> = {
  S: 0,
  A: 1,
  B: 2,
  C: 3,
}

type CreatorSort = 'level' | 'registration' | 'activity'

type CreatorFormState = {
  tiktokUrl: string
  whatsappPhone: string
  name: string
  category: CreatorCategory | ''
  store: CreatorStore | ''
  followReason: FollowReason | ''
  followReasonDetail: string
  notes: string
  stage: CollaborationStage
  level: CreatorLevel | ''
}

const emptyCreatorForm: CreatorFormState = {
  tiktokUrl: '',
  whatsappPhone: '',
  name: '',
  category: '',
  store: '',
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

function formatCreatorDate(value: string) {
  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? value.slice(0, 10) : date.toISOString().slice(0, 10)
}

function CreatorArchivePage() {
  const creatorRecords = useCreators()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<CreatorSort>('level')
  const [level, setLevel] = useState<'全部' | CreatorLevel>('全部')
  const [stage, setStage] = useState<CollaborationStage | null>(null)
  const [category, setCategory] = useState<CreatorCategory | null>(null)
  const [store, setStore] = useState<CreatorStore | null>(null)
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
        const matchesStore = store === null || creator.store === store

        return (
          matchesQuery &&
          matchesLevel &&
          matchesStage &&
          matchesCategory &&
          matchesStore
        )
      })
      .sort((left, right) => {
        if (sort === 'level') {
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
        }

        if (sort === 'activity') {
          const activityDifference =
            new Date(right.lastActiveAt).getTime() -
            new Date(left.lastActiveAt).getTime()

          if (activityDifference !== 0) {
            return activityDifference
          }
        }

        const registrationDifference =
          new Date(right.joinedAt).getTime() - new Date(left.joinedAt).getTime()

        if (registrationDifference !== 0) {
          return registrationDifference
        }

        return left.name.localeCompare(right.name, 'en')
      })
  }, [category, creatorRecords, level, query, sort, stage, store])

  const activeFilterCount =
    Number(level !== '全部') +
    Number(stage !== null) +
    Number(category !== null) +
    Number(store !== null)

  const totalPages = Math.max(1, Math.ceil(visibleCreators.length / creatorsPerPage))
  const currentPage = Math.min(page, totalPages)
  const firstCreatorIndex = (currentPage - 1) * creatorsPerPage
  const paginatedCreators = visibleCreators.slice(
    firstCreatorIndex,
    firstCreatorIndex + creatorsPerPage,
  )

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [currentPage])

  useEffect(() => {
    setPage(1)
  }, [category, level, query, sort, stage, store])

  const isEditing = dialog?.mode === 'edit'

  const openEditDialog = (id: string) => {
    const record = creatorRecords.find((creator) => creator.id === id)

    if (!record) {
      return
    }

    setCreatorForm({
      tiktokUrl: record.tiktokUrl,
      whatsappPhone: record.whatsappPhone ?? '',
      name: record.name,
      category: record.category,
      store: record.store,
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

    if (
      !tiktokUrl ||
      !name ||
      !creatorForm.category ||
      !creatorForm.store ||
      !creatorForm.followReason
    ) {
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
      whatsappPhone: creatorForm.whatsappPhone.trim() || undefined,
      category: creatorForm.category,
      store: creatorForm.store,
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
            <p>Long-term creator relationships</p>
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
                onChange={(event) => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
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

            <Link
              className="archive-add-trigger"
              to="/samples"
            >
              <span aria-hidden="true">＋</span>
              登记合作
            </Link>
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
                    onClick={() => {
                      setLevel(option)
                      setPage(1)
                    }}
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
                    onClick={() => {
                      setStage((current) => (current === option ? null : option))
                      setPage(1)
                    }}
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
                    onClick={() => {
                      setCategory((current) => (current === option ? null : option))
                      setPage(1)
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="archive-filter-group">
              <p>店铺</p>
              <div className="archive-filter-options">
                {stores.map((option) => (
                  <button
                    type="button"
                    key={option}
                    className={store === option ? 'is-selected' : ''}
                    aria-pressed={store === option}
                    onClick={() => {
                      setStore((current) => (current === option ? null : option))
                      setPage(1)
                    }}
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
              <span>
                {visibleCreators.length > 0
                  ? `第 ${firstCreatorIndex + 1}-${Math.min(
                      firstCreatorIndex + creatorsPerPage,
                      visibleCreators.length,
                    )} 位，共 ${visibleCreators.length} 位达人`
                  : '0 位达人'}
              </span>
              <label className="archive-sort">
                <span>排序</span>
                <select
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as CreatorSort)
                    setPage(1)
                  }}
                >
                  <option value="level">等级优先</option>
                  <option value="registration">登记时间</option>
                  <option value="activity">最近活动</option>
                </select>
              </label>
              <ExportButton
                disabled={visibleCreators.length === 0}
                onExport={() =>
                  exportCsv('Loom_达人库', visibleCreators, [
                    { header: '达人昵称', value: (creator) => creator.name },
                    { header: 'TikTok 链接', value: (creator) => creator.tiktokUrl },
                    { header: 'WhatsApp 电话', value: (creator) => creator.whatsappPhone },
                    { header: '达人等级', value: (creator) => creator.level },
                    { header: '合作阶段', value: (creator) => creator.stage },
                    { header: '类目', value: (creator) => creator.category },
                    { header: '店铺', value: (creator) => creator.store },
                    { header: '合作次数', value: (creator) => creator.collaborations },
                    { header: '最近订单数', value: (creator) => creator.latestOrderCount },
                    { header: '最近核验 GMV', value: (creator) => creator.gmv },
                    { header: '统计周期', value: (creator) => creator.latestWindowType ? snapshotWindowLabels[creator.latestWindowType] : '' },
                    { header: '核验日期', value: (creator) => creator.latestVerifiedAt ? formatCreatorDate(creator.latestVerifiedAt) : '' },
                    { header: '关注原因', value: (creator) => creator.followReason },
                    { header: '关注原因补充', value: (creator) => creator.followReasonDetail },
                    { header: '备注', value: (creator) => creator.notes },
                    { header: '首次录入日期', value: (creator) => formatCreatorDate(creator.joinedAt) },
                    { header: '录入人', value: (creator) => creator.addedBy },
                    { header: '最近活动日期', value: (creator) => formatCreatorDate(creator.lastActiveAt) },
                    { header: '达人编号', value: (creator) => creator.id },
                  ])
                }
              />
            </div>
          </div>

          {visibleCreators.length > 0 ? (
            <div className="creator-list">
              {paginatedCreators.map((creator) => (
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
                      <dt>最近核验 GMV</dt>
                      <dd>
                        {creator.gmv === null
                          ? '—'
                          : currencyFormatter.format(creator.gmv)}
                      </dd>
                    </div>
                    <div>
                      <dt>订单数</dt>
                      <dd>{creator.latestOrderCount === null || creator.latestOrderCount === undefined ? '—' : `${creator.latestOrderCount} 单`}</dd>
                    </div>
                    <div>
                      <dt>统计周期</dt>
                      <dd>{creator.latestWindowType ? snapshotWindowLabels[creator.latestWindowType] : '—'}</dd>
                    </div>
                    <div>
                      <dt>核验日期</dt>
                      <dd>{creator.latestVerifiedAt ? formatCreatorDate(creator.latestVerifiedAt) : '—'}</dd>
                    </div>
                  </dl>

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
              <p>达人资产待确认</p>
              <h3>暂时没有已确认入库的达人</h3>
              <span>
                出单后需由负责人确认入库；历史寄样记录可在 <Link to="/samples">寄样管理</Link> 中查看。
              </span>
            </div>
          )}

          <ListPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onChange={setPage}
            label="达人库分页"
          />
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

              <div className="creator-form__row">
                <label className="creator-field">
                  <span>店铺 *</span>
                  <select
                    required
                    value={creatorForm.store}
                    onChange={(event) =>
                      updateCreatorField(
                        'store',
                        event.target.value as CreatorStore | '',
                      )
                    }
                  >
                    <option value="">选择店铺</option>
                    {stores.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                {isEditing && (
                  <label className="creator-field">
                    <span>WhatsApp（选填）</span>
                    <input
                      type="tel"
                      maxLength={32}
                      value={creatorForm.whatsappPhone}
                      onChange={(event) =>
                        updateCreatorField('whatsappPhone', event.target.value)
                      }
                      placeholder="+1 555 123 4567"
                    />
                  </label>
                )}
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
