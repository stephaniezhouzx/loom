import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  collaborationRecords,
  type CollaborationLane,
} from '../data/collaborations.ts'
import './CollaborationCenterPage.css'

type StatusFilter = '全部' | CollaborationLane

const statusFilters: StatusFilter[] = [
  '全部',
  '待处理',
  '合作推进',
  '待发布',
  '已完成',
  '异常',
]

const ownerOptions = [
  '全部负责人',
  ...Array.from(new Set(collaborationRecords.map((record) => record.owner))),
]

const gmvFormatter = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0,
})

function CollaborationCenterPage() {
  const [activeStatus, setActiveStatus] = useState<StatusFilter>('全部')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedOwner, setSelectedOwner] = useState('全部负责人')
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const deferredSearchTerm = useDeferredValue(searchTerm.trim().toLocaleLowerCase())

  const statusCounts = statusFilters.reduce<Record<StatusFilter, number>>(
    (counts, status) => {
      counts[status] =
        status === '全部'
          ? collaborationRecords.length
          : collaborationRecords.filter((record) => record.lane === status).length
      return counts
    },
    {
      全部: 0,
      待处理: 0,
      合作推进: 0,
      待发布: 0,
      已完成: 0,
      异常: 0,
    },
  )

  const filteredRecords = collaborationRecords.filter((record) => {
    const matchesStatus =
      activeStatus === '全部' || record.lane === activeStatus
    const matchesOwner =
      selectedOwner === '全部负责人' || record.owner === selectedOwner
    const searchableText = [
      record.creatorName,
      record.title,
      record.product,
      record.stage,
      record.nextAction,
    ]
      .join(' ')
      .toLocaleLowerCase()
    const matchesSearch = searchableText.includes(deferredSearchTerm)

    return matchesStatus && matchesOwner && matchesSearch
  })

  const totalGmv = collaborationRecords.reduce(
    (total, record) => total + (record.gmv ?? 0),
    0,
  )
  const progressCount = collaborationRecords.filter(
    (record) => record.lane === '合作推进',
  ).length

  function getResultSummary(record: (typeof collaborationRecords)[number]) {
    if (record.lane === '异常') {
      return '延期 3 天'
    }

    if (record.lane === '已完成' && record.gmv !== null) {
      return `GMV ${gmvFormatter.format(record.gmv)}`
    }

    if (record.lane === '合作推进') {
      return '推进中'
    }

    return record.lane
  }

  return (
    <main className="center-page">
      <section className="center-shell">
        <header className="center-header">
          <div className="center-heading">
            <p>Loom · Collaboration Center</p>
            <h1>合作管理</h1>
            <span>管理每一次合作推进，确保达人关系持续产生价值。</span>
          </div>

          <div className="center-tools">
            <label className="center-search">
              <span aria-hidden="true"></span>
              <span className="center-search__label">搜索合作</span>
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="达人、合作或产品"
              />
            </label>
            <button
              type="button"
              className={`center-filter-button${isFilterOpen ? ' is-open' : ''}`}
              onClick={() => setIsFilterOpen((isOpen) => !isOpen)}
              aria-expanded={isFilterOpen}
              aria-controls="collaboration-owner-filter"
            >
              筛选 <span aria-hidden="true">{isFilterOpen ? '−' : '+'}</span>
            </button>
          </div>
        </header>

        {isFilterOpen && (
          <div className="center-owner-filter" id="collaboration-owner-filter">
            <span>负责人</span>
            <div>
              {ownerOptions.map((owner) => (
                <button
                  type="button"
                  className={selectedOwner === owner ? 'is-active' : ''}
                  onClick={() => setSelectedOwner(owner)}
                  key={owner}
                >
                  {owner}
                </button>
              ))}
            </div>
          </div>
        )}

        <section className="center-overview" aria-label="合作数据概览">
          <div className="center-overview__intro">
            <p>This month</p>
            <h2>合作概览</h2>
          </div>
          <dl>
            <div>
              <dt>本月合作</dt>
              <dd>{collaborationRecords.length}</dd>
            </div>
            <div>
              <dt>合作推进</dt>
              <dd>{progressCount}</dd>
            </div>
            <div>
              <dt>待发布</dt>
              <dd>{statusCounts['待发布']}</dd>
            </div>
            <div>
              <dt>已完成</dt>
              <dd>{statusCounts['已完成']}</dd>
            </div>
            <div className="center-overview__gmv">
              <dt>累计 GMV</dt>
              <dd>{gmvFormatter.format(totalGmv)}</dd>
            </div>
          </dl>
        </section>

        <nav className="center-status-nav" aria-label="合作状态">
          {statusFilters.map((status) => (
            <button
              type="button"
              className={activeStatus === status ? 'is-active' : ''}
              onClick={() => setActiveStatus(status)}
              aria-pressed={activeStatus === status}
              key={status}
            >
              <span>{status}</span>
              {status !== '已完成' && <small>{statusCounts[status]}</small>}
            </button>
          ))}
        </nav>

        <section className="center-list-section" aria-labelledby="collaboration-list-title">
          <div className="center-list-heading">
            <div>
              <p>Active relationships</p>
              <h2 id="collaboration-list-title">合作推进</h2>
            </div>
            <span>{filteredRecords.length} 条合作</span>
          </div>

          <div className="center-list-labels" aria-hidden="true">
            <span>达人 / 合作</span>
            <span>产品</span>
            <span>当前阶段</span>
            <span>下一步</span>
            <span>负责人</span>
            <span>合作结果</span>
          </div>

          <div className="center-list">
            {filteredRecords.map((record) => (
              <Link
                className="center-row"
                to={`/creator/${record.creatorId}/collaboration/${record.id}`}
                state={{ from: '/collaborations' }}
                aria-label={`查看 ${record.creatorName} 的 ${record.title}`}
                key={`${record.creatorId}-${record.id}`}
              >
                <div className="center-row__collaboration">
                  <div className="center-row__avatar" aria-hidden="true">
                    {record.creatorName.slice(0, 1)}
                  </div>
                  <div>
                    <div className="center-row__creator">
                      <h3>{record.creatorName}</h3>
                      {record.creatorLevel && <span>{record.creatorLevel}级</span>}
                    </div>
                    <p>{record.title}</p>
                    <small>开始于 {record.startedAt}</small>
                  </div>
                </div>

                <div className="center-row__field center-row__product">
                  <span>产品</span>
                  <strong>{record.product}</strong>
                </div>

                <div className="center-row__field center-row__stage">
                  <span>当前阶段</span>
                  <strong className={`is-${record.lane}`}>{record.stage}</strong>
                </div>

                <div className="center-row__field center-row__next">
                  <span>下一步</span>
                  <strong>{record.nextAction}</strong>
                </div>

                <div className="center-row__field center-row__owner">
                  <span>负责人</span>
                  <strong>{record.owner}</strong>
                </div>

                <div className="center-row__result">
                  <strong>{getResultSummary(record)}</strong>
                  <span>更新 {record.updatedAt.split(' ')[0]}</span>
                </div>
              </Link>
            ))}
          </div>

          {filteredRecords.length === 0 && (
            <div className="center-empty-state">
              <p>没有符合当前条件的合作。</p>
              <button
                type="button"
                onClick={() => {
                  setActiveStatus('全部')
                  setSelectedOwner('全部负责人')
                  setSearchTerm('')
                }}
              >
                清除筛选
              </button>
            </div>
          )}
        </section>
      </section>
    </main>
  )
}

export default CollaborationCenterPage
