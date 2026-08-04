import { Link, useLocation, useParams } from 'react-router-dom'
import { collaborationRecords } from '../data/collaborations.ts'
import { creators } from '../data/creators.ts'
import './CollaborationDetailPage.css'

type TimelineStep = {
  label: string
  date: string
  state: 'complete' | 'current' | 'upcoming'
}

type CollaborationNote = {
  date: string
  content: string
}

type CollaborationDetail = {
  creatorName: string
  title: string
  recordNumber: string
  product: string
  relationshipStatus: string
  dateRange: string
  platform: string
  owner: string
  publishStatus: string
  gmv: string
  timeline: TimelineStep[]
  sales: {
    orders: string
    commission: string
    roi: string
  }
  content: {
    videoUrl: string
    publishedAt: string
    views: string
    watchTime: string
    engagement: string
    type: string
  }
  notes: CollaborationNote[]
}

const collaborationSummaries: Record<
  string,
  { title: string; gmv: string; status: string }
> = {
  'mia-chen:1': { title: '夏季新品直播合作', gmv: '¥86,000', status: '已发布' },
  'mia-chen:2': { title: '春季品牌内容', gmv: '¥42,000', status: '已发布' },
  'mia-chen:3': { title: '年度大促', gmv: '¥65,000', status: '已发布' },
  'aiden-liu:1': { title: '新品开箱内容', gmv: '¥32,800', status: '已发布' },
  'sophie-lin:1': { title: '夏日生活方式短片', gmv: '¥21,600', status: '已发布' },
  'sophie-lin:2': { title: '新品预热内容', gmv: '¥18,400', status: '已发布' },
  'sophie-lin:3': { title: '品牌寄样合作', gmv: '¥12,300', status: '已完成' },
  'ryan-wu:1': { title: '品牌故事短片', gmv: '¥38,600', status: '已发布' },
  'ryan-wu:2': { title: '618 内容投放', gmv: '¥45,200', status: '已发布' },
  'ryan-wu:3': { title: '春季新品合作', gmv: '¥35,100', status: '已发布' },
}

const collaborationCurrencyFormatter = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0,
})

const miaSummerLive: CollaborationDetail = {
  creatorName: 'Mia Chen',
  title: '夏季新品直播合作',
  recordNumber: 'Collaboration #009',
  product: 'CRDC 球衣展示框',
  relationshipStatus: '已完成',
  dateRange: '2026.07.10 - 2026.07.30',
  platform: 'TikTok',
  owner: 'Stephanie',
  publishStatus: '已发布',
  gmv: '¥86,000',
  timeline: [
    { label: '邀约', date: '2026.07.10', state: 'complete' },
    { label: '样品寄出', date: '2026.07.12', state: 'complete' },
    { label: '达人签收', date: '2026.07.18', state: 'complete' },
    { label: '视频发布', date: '2026.07.30', state: 'complete' },
    { label: '数据复盘', date: '进行中', state: 'current' },
  ],
  sales: {
    orders: '642',
    commission: '¥12,900',
    roi: '5.8',
  },
  content: {
    videoUrl: 'https://www.tiktok.com/@mia.chen/video/009',
    publishedAt: '2026.07.30',
    views: '356,000',
    watchTime: '18s',
    engagement: '9.2%',
    type: '开箱 / 使用展示',
  },
  notes: [
    { date: '07.10', content: '达人主动询问产品特点，重点关注实际展示效果' },
    { date: '07.18', content: '主动反馈包装体验很好，愿意参与后续新品测试' },
    { date: '07.28', content: '主动确认发布时间，并表示愿意配合下一轮内容' },
  ],
}

function createFallbackDetail(
  creatorId: string,
  collaborationId: string,
): CollaborationDetail {
  const creator = creators.find((item) => item.id === creatorId)
  const centerRecord = collaborationRecords.find(
    (record) =>
      record.creatorId === creatorId && record.id === collaborationId,
  )
  const archiveSummary = collaborationSummaries[`${creatorId}:${collaborationId}`]
  const summary = centerRecord
    ? {
        title: centerRecord.title,
        gmv:
          centerRecord.gmv === null
            ? '—'
            : collaborationCurrencyFormatter.format(centerRecord.gmv),
        status: centerRecord.stage,
      }
    : archiveSummary
  const creatorName = centerRecord?.creatorName ?? creator?.name ?? 'Creator'
  const owner = centerRecord?.owner ?? creator?.addedBy ?? 'Stephanie'

  return {
    creatorName,
    title: summary?.title ?? '合作记录',
    recordNumber: `Collaboration #${String(collaborationId).padStart(3, '0')}`,
    product: centerRecord?.product ?? creator?.category ?? '产品待补充',
    relationshipStatus: centerRecord?.lane ?? '已完成',
    dateRange: '合作周期待补充',
    platform: 'TikTok',
    owner,
    publishStatus: summary?.status ?? '已完成',
    gmv: summary?.gmv ?? '—',
    timeline: centerRecord
      ? [
          { label: '邀约', date: '已完成', state: 'complete' },
          { label: '样品寄出', date: '已完成', state: 'complete' },
          { label: '达人签收', date: '已完成', state: 'complete' },
          { label: centerRecord.stage, date: '当前节点', state: 'current' },
          { label: '数据复盘', date: '尚未开始', state: 'upcoming' },
        ]
      : [
          { label: '邀约', date: '已完成', state: 'complete' },
          { label: '样品寄出', date: '已完成', state: 'complete' },
          { label: '达人签收', date: '已完成', state: 'complete' },
          { label: '内容发布', date: '已完成', state: 'complete' },
          { label: '数据复盘', date: '待补充', state: 'current' },
        ],
    sales: {
      orders: '待同步',
      commission: '待同步',
      roi: '待同步',
    },
    content: {
      videoUrl: '',
      publishedAt: '待补充',
      views: '待同步',
      watchTime: '待同步',
      engagement: '待同步',
      type: '待补充',
    },
    notes: [{ date: '—', content: '等待补充关键合作节点' }],
  }
}

function CollaborationDetailPage() {
  const { creatorId = '', collaborationId = '' } = useParams()
  const location = useLocation()
  const sourceState = location.state as { from?: string } | null
  const collaboration =
    creatorId === 'mia-chen' && collaborationId === '1'
      ? miaSummerLive
      : createFallbackDetail(creatorId, collaborationId)
  const isFromCollaborationCenter = sourceState?.from === '/collaborations'
  const backTarget = isFromCollaborationCenter
    ? '/collaborations'
    : `/creator/${creatorId}`
  const backLabel = isFromCollaborationCenter
    ? '返回合作管理'
    : `返回 ${collaboration.creatorName}`

  return (
    <main className="collaboration-page">
      <section className="collaboration-shell">
        <nav className="collaboration-nav" aria-label="合作记录导航">
          <Link
            className="collaboration-back-link"
            to={backTarget}
            state={sourceState?.from ? { from: sourceState.from } : undefined}
          >
            <span aria-hidden="true">←</span>
            {backLabel}
          </Link>
        </nav>

        <header className="collaboration-identity">
          <div className="collaboration-record-mark" aria-hidden="true">
            <span>Archive</span>
            <strong>{collaboration.recordNumber.replace('Collaboration ', '')}</strong>
          </div>

          <div className="collaboration-intro">
            <p className="collaboration-eyebrow">Collaboration Archive</p>
            <h1>{collaboration.title}</h1>
            <div className="collaboration-intro__meta">
              <span>{collaboration.product}</span>
              <span>{collaboration.relationshipStatus}</span>
              <span>{collaboration.dateRange}</span>
            </div>
          </div>

          <dl className="collaboration-owner-meta" aria-label="合作基本信息">
            <div>
              <dt>平台</dt>
              <dd>{collaboration.platform}</dd>
            </div>
            <div>
              <dt>负责人</dt>
              <dd>{collaboration.owner}</dd>
            </div>
          </dl>

          <dl className="collaboration-outcome" aria-label="合作结果摘要">
            <div>
              <dt>合作状态</dt>
              <dd>{collaboration.publishStatus}</dd>
            </div>
            <div>
              <dt>GMV</dt>
              <dd>{collaboration.gmv}</dd>
            </div>
          </dl>
        </header>

        <div className="collaboration-primary-grid">
          <section className="collaboration-panel collaboration-progress" aria-labelledby="progress-title">
            <div className="collaboration-section-heading">
              <div>
                <p>Relationship progress</p>
                <h2 id="progress-title">合作流程</h2>
              </div>
              <span>5 个关键节点</span>
            </div>

            <ol className="collaboration-timeline">
              {collaboration.timeline.map((step) => (
                <li className={`is-${step.state}`} key={step.label}>
                  <span className="collaboration-timeline__dot" aria-hidden="true"></span>
                  <div>
                    <h3>{step.label}</h3>
                    <p>{step.date}</p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="collaboration-progress__note">
              流程节点将成为未来自动生成 Dashboard 待办的依据。
            </p>
          </section>

          <section className="collaboration-panel collaboration-sales" aria-labelledby="sales-title">
            <div className="collaboration-section-heading">
              <div>
                <p>Business result</p>
                <h2 id="sales-title">销售表现</h2>
              </div>
            </div>

            <dl className="collaboration-sales-grid">
              <div className="collaboration-sales-grid__primary">
                <dt>GMV</dt>
                <dd>{collaboration.gmv}</dd>
              </div>
              <div>
                <dt>订单</dt>
                <dd>{collaboration.sales.orders}</dd>
              </div>
              <div>
                <dt>佣金</dt>
                <dd>{collaboration.sales.commission}</dd>
              </div>
              <div>
                <dt>ROI</dt>
                <dd>{collaboration.sales.roi}</dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="collaboration-secondary-grid">
          <section className="collaboration-panel collaboration-content" aria-labelledby="content-title">
            <div className="collaboration-section-heading">
              <div>
                <p>Content performance</p>
                <h2 id="content-title">内容表现</h2>
              </div>
              {collaboration.content.videoUrl && (
                <a href={collaboration.content.videoUrl} target="_blank" rel="noreferrer">
                  查看 TikTok 视频 ↗
                </a>
              )}
            </div>

            <dl className="collaboration-content-grid">
              <div>
                <dt>发布时间</dt>
                <dd>{collaboration.content.publishedAt}</dd>
              </div>
              <div>
                <dt>播放量</dt>
                <dd>{collaboration.content.views}</dd>
              </div>
              <div>
                <dt>平均观看时长</dt>
                <dd>{collaboration.content.watchTime}</dd>
              </div>
              <div>
                <dt>互动率</dt>
                <dd>{collaboration.content.engagement}</dd>
              </div>
              <div className="collaboration-content-grid__wide">
                <dt>内容类型</dt>
                <dd>{collaboration.content.type}</dd>
              </div>
            </dl>
          </section>

          <section className="collaboration-panel collaboration-notes" aria-labelledby="notes-title">
            <div className="collaboration-section-heading">
              <div>
                <p>Relationship Notes</p>
                <h2 id="notes-title">关系记录</h2>
              </div>
              <span>关键节点</span>
            </div>

            <ol className="collaboration-notes-list">
              {collaboration.notes.map((note, index) => (
                <li key={`${note.date}-${index}`}>
                  <time>{note.date}</time>
                  <p>{note.content}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </section>
    </main>
  )
}

export default CollaborationDetailPage
