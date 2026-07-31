import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  creators,
  type CollaborationStage,
  type CreatorCategory,
  type CreatorLevel,
} from '../data/creators.ts'
import './CreatorArchivePage.css'

const levels: Array<'全部' | CreatorLevel> = ['全部', 'S', 'A', 'B', 'C']
const stages: CollaborationStage[] = ['待合作', '初次合作', '持续合作']
const categories: CreatorCategory[] = ['CRDC', '厨具', '其他']

const levelPriority: Record<CreatorLevel, number> = {
  S: 0,
  A: 1,
  B: 2,
  C: 3,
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
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState<'全部' | CreatorLevel>('全部')
  const [stage, setStage] = useState<CollaborationStage | null>(null)
  const [category, setCategory] = useState<CreatorCategory | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const visibleCreators = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()

    return creators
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
        const levelDifference =
          levelPriority[left.level] - levelPriority[right.level]

        if (levelDifference !== 0) {
          return levelDifference
        }

        return (
          new Date(right.lastActiveAt).getTime() -
          new Date(left.lastActiveAt).getTime()
        )
      })
  }, [category, level, query, stage])

  const activeFilterCount =
    Number(level !== '全部') + Number(stage !== null) + Number(category !== null)

  return (
    <main className="archive-page">
      <section className="archive-shell">
        <header className="archive-header">
          <div className="archive-brand">
            <div className="archive-brand__mark" aria-hidden="true">
              <span></span>
            </div>
            <span className="archive-brand__name">Loom</span>
            <span className="archive-brand__divider" aria-hidden="true"></span>
            <span className="archive-brand__context">Relationship workspace</span>
          </div>

          <div className="archive-heading">
            <p>Long-term creator relationships</p>
            <h1>Creator Archive</h1>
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
              <p>Archive</p>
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
                      className={`archive-card__avatar archive-card__avatar--${creator.level.toLocaleLowerCase()}`}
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
                        <Link to={`/creator/${creator.id}`}>{creator.name}</Link>
                        <span
                          className={`archive-card__level archive-card__level--${creator.level.toLocaleLowerCase()}`}
                        >
                          {creator.level}
                        </span>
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
                      <dd>{currencyFormatter.format(creator.gmv)}</dd>
                    </div>
                  </dl>

                  <div className="archive-card__activity">
                    <span>最近活动</span>
                    <time dateTime={creator.lastActiveAt}>
                      {activityFormatter.format(new Date(creator.lastActiveAt))}
                    </time>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="archive-empty">
              <p>No matching creators</p>
              <h3>暂时没有符合条件的达人</h3>
              <span>调整搜索词，或再次点击已选阶段与类目以取消筛选。</span>
            </div>
          )}
        </section>
      </section>
    </main>
  )
}

export default CreatorArchivePage
