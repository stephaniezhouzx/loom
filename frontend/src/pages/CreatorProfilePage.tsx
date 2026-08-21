import { Link, useLocation, useParams } from 'react-router-dom'
import { useCreator } from '../lib/creatorStore.ts'
import type { Creator, CreatorCategory } from '../data/creators.ts'
import './CreatorProfilePage.css'

type CollaborationRecord = {
  title: string
  status: string
  gmv: string
}

type CreatorProfile = {
  name: string
  level: string | null
  relationshipStatus: string
  platform: string
  owner: string
  collaborations: number
  lastCollaboration: string
  sales: {
    revenue: string
    orders: string
    averageRevenue: string
  }
  content: {
    views: string
    averageViews: string
    engagement: string
  }
  relationship: {
    repeatStatus: string
    response: string
    lastContact: string
  }
  currentCollaboration: {
    title: string
    status: string
    product: string
    currentStep: string
    nextStep: string
    owner: string
  }
  history: CollaborationRecord[]
}

const creatorProfiles: Record<string, CreatorProfile> = {
  'mia-chen': {
    name: 'Mia Chen',
    level: 'S级',
    relationshipStatus: '长期合作',
    platform: 'TikTok',
    owner: 'Stephanie',
    collaborations: 8,
    lastCollaboration: '2026.07.18',
    sales: {
      revenue: '¥286,400',
      orders: '3,218 订单',
      averageRevenue: '¥35,800 / 合作',
    },
    content: {
      views: '128.6万',
      averageViews: '16.1万 / 条',
      engagement: '8.4% 互动率',
    },
    relationship: {
      repeatStatus: '二次合作',
      response: '回复及时',
      lastContact: '2026.07.30',
    },
    currentCollaboration: {
      title: '夏季新品直播合作',
      status: '等待发布',
      product: 'CRDC 球衣展示框',
      currentStep: '已签收，等待视频',
      nextStep: '8月3日提醒达人发布',
      owner: 'Stephanie',
    },
    history: [
      { title: '夏季新品直播', status: '已发布', gmv: '¥86,000' },
      { title: '春季品牌内容', status: '已发布', gmv: '¥42,000' },
      { title: '年度大促', status: '已发布', gmv: '¥65,000' },
    ],
  },
  'aiden-liu': {
    name: 'Aiden Liu',
    level: 'A级',
    relationshipStatus: '首次合作',
    platform: 'TikTok',
    owner: 'Stephanie',
    collaborations: 1,
    lastCollaboration: '2026.07.29',
    sales: {
      revenue: '¥32,800',
      orders: '386 订单',
      averageRevenue: '¥32,800 / 合作',
    },
    content: {
      views: '62.4万',
      averageViews: '62.4万 / 条',
      engagement: '7.1% 互动率',
    },
    relationship: {
      repeatStatus: '首次合作',
      response: '回复稳定',
      lastContact: '2026.07.29',
    },
    currentCollaboration: {
      title: '新品短视频合作',
      status: '素材制作中',
      product: 'CRDC 球衣展示框',
      currentStep: '脚本已确认，等待初稿',
      nextStep: '8月4日跟进视频初稿',
      owner: 'Stephanie',
    },
    history: [
      { title: '新品开箱内容', status: '已发布', gmv: '¥32,800' },
    ],
  },
  'sophie-lin': {
    name: 'Sophie Lin',
    level: 'B级',
    relationshipStatus: '长期合作',
    platform: 'TikTok',
    owner: 'Stephanie',
    collaborations: 3,
    lastCollaboration: '2026.07.28',
    sales: {
      revenue: '¥52,300',
      orders: '618 订单',
      averageRevenue: '¥17,433 / 合作',
    },
    content: {
      views: '34.8万',
      averageViews: '11.6万 / 条',
      engagement: '6.6% 互动率',
    },
    relationship: {
      repeatStatus: '二次合作',
      response: '回复稳定',
      lastContact: '2026.07.28',
    },
    currentCollaboration: {
      title: '秋季内容合作',
      status: '商务确认中',
      product: '厨具新品',
      currentStep: '档期已确认，等待签回',
      nextStep: '8月2日确认合作单',
      owner: 'Stephanie',
    },
    history: [
      { title: '夏日生活方式短片', status: '已发布', gmv: '¥21,600' },
      { title: '新品预热内容', status: '已发布', gmv: '¥18,400' },
      { title: '品牌寄样合作', status: '已完成', gmv: '¥12,300' },
    ],
  },
  'ryan-wu': {
    name: 'Ryan Wu',
    level: 'A级',
    relationshipStatus: '长期合作',
    platform: 'TikTok',
    owner: 'Stephanie',
    collaborations: 6,
    lastCollaboration: '2026.07.31',
    sales: {
      revenue: '¥118,900',
      orders: '1,392 订单',
      averageRevenue: '¥19,817 / 合作',
    },
    content: {
      views: '78.2万',
      averageViews: '13万 / 条',
      engagement: '7.8% 互动率',
    },
    relationship: {
      repeatStatus: '二次合作',
      response: '回复及时',
      lastContact: '2026.07.31',
    },
    currentCollaboration: {
      title: '品牌内容投放',
      status: '复盘中',
      product: '品牌内容合作',
      currentStep: '本轮投放已结束',
      nextStep: '8月5日完成合作复盘',
      owner: 'Stephanie',
    },
    history: [
      { title: '品牌故事短片', status: '已发布', gmv: '¥38,600' },
      { title: '618 内容投放', status: '已发布', gmv: '¥45,200' },
      { title: '春季新品合作', status: '已发布', gmv: '¥35,100' },
    ],
  },
}

const categoryPlatforms: Record<CreatorCategory, string> = {
  框类: 'TikTok',
  厨房用品: 'TikTok',
}

const profileCurrencyFormatter = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0,
})

function formatProfileDate(date: string) {
  const value = new Date(date)
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')

  return `${year}.${month}.${day}`
}

function createArchiveProfile(record: Creator): CreatorProfile {
  const isProspect = record.stage === '待合作'
  const revenue =
    record.gmv === null ? '—' : profileCurrencyFormatter.format(record.gmv)
  const averageRevenue =
    record.gmv === null || record.collaborations === 0
      ? '暂无合作数据'
      : `${profileCurrencyFormatter.format(record.gmv / record.collaborations)} / 合作`

  return {
    name: record.name,
    level: record.level ? `${record.level}级` : null,
    relationshipStatus: record.stage,
    platform: categoryPlatforms[record.category],
    owner: record.addedBy,
    collaborations: record.collaborations,
    lastCollaboration: isProspect ? '—' : formatProfileDate(record.lastActiveAt),
    sales: {
      revenue,
      orders: isProspect ? '暂无订单' : '待同步订单',
      averageRevenue,
    },
    content: {
      views: '—',
      averageViews: '暂无内容数据',
      engagement: '待同步互动率',
    },
    relationship: {
      repeatStatus: isProspect ? '尚未合作' : record.stage,
      response: isProspect ? '待首次联系' : '持续跟进',
      lastContact: formatProfileDate(record.lastActiveAt),
    },
    currentCollaboration: {
      title: isProspect ? '建立首次联系' : '关系维护与下一次合作',
      status: isProspect ? '待联系' : record.stage,
      product: isProspect ? '尚未确定' : record.category,
      currentStep: isProspect ? '已加入达人库' : '保持合作沟通',
      nextStep: isProspect ? '安排首次联系' : '确认下一次合作机会',
      owner: record.addedBy,
    },
    history: isProspect
      ? []
      : Array.from(
          { length: Math.min(record.collaborations, 3) },
          (_, index) => ({
            title: `历史合作 ${String(index + 1).padStart(2, '0')}`,
            status: '已完成',
            gmv: index === 0 ? revenue : '待补充',
          }),
        ),
  }
}

/**
 * 达人库是身份与商业数据的准，示例档案补上 store 还没有建模的
 * 内容表现、历史合作与当前合作细节。
 */
function mergeProfile(
  archive: CreatorProfile,
  mock: CreatorProfile | undefined,
): CreatorProfile {
  if (!mock) {
    return archive
  }

  return {
    ...mock,
    name: archive.name,
    level: archive.level,
    relationshipStatus: archive.relationshipStatus,
    platform: archive.platform,
    owner: archive.owner,
    collaborations: archive.collaborations,
    lastCollaboration: archive.lastCollaboration,
    currentCollaboration: {
      ...mock.currentCollaboration,
      status: archive.currentCollaboration.status,
      owner: archive.currentCollaboration.owner,
    },
    sales: {
      ...mock.sales,
      revenue: archive.sales.revenue,
      averageRevenue: archive.sales.averageRevenue,
    },
  }
}

function CreatorProfilePage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const { creator: record, isLoading, hasError } = useCreator(id)
  const sourceState = location.state as { from?: string } | null
  const isFromDashboard = sourceState?.from === '/dashboard'
  const backTarget = isFromDashboard ? '/dashboard' : '/creators'
  const backLabel = isFromDashboard ? '返回今日关注' : '返回达人库'

  if (isLoading || !record) {
    return (
      <main className="profile-page">
        <section className="profile-shell">
          <nav className="profile-nav" aria-label="达人档案导航">
            <Link className="profile-back-link" to={backTarget}>
              <span aria-hidden="true">←</span>
              {backLabel}
            </Link>
          </nav>

          <section className="profile-history-block" aria-live="polite">
            <p className="profile-history__empty">
              {isLoading
                ? '正在读取这位达人的真实档案…'
                : hasError
                  ? '暂时无法读取这位达人的档案，请返回后重试。'
                  : '没有找到这位达人的档案。'}
            </p>
          </section>
        </section>
      </main>
    )
  }

  const creator = mergeProfile(createArchiveProfile(record), creatorProfiles[id])
  const relationshipLabel = creator.level
    ? `${creator.level} · ${creator.relationshipStatus}`
    : creator.relationshipStatus

  return (
    <main className="profile-page">
      <section className="profile-shell">
        <nav className="profile-nav" aria-label="达人档案导航">
          <Link className="profile-back-link" to={backTarget}>
            <span aria-hidden="true">←</span>
            {backLabel}
          </Link>
        </nav>

        <header className="profile-identity">
          <div className="profile-avatar" aria-hidden="true">
            {creator.name.slice(0, 1)}
          </div>

          <div className="profile-intro">
            <p className="profile-eyebrow">Creator relationship</p>
            <div className="profile-title-row">
              <h1>{creator.name}</h1>
              <span className="profile-level">{relationshipLabel}</span>
            </div>
            <p className="profile-relationship-copy">
              {creator.relationshipStatus === '持续合作'
                ? '长期合作达人'
                : `${creator.relationshipStatus}达人`}
            </p>
          </div>

          <dl className="profile-identity-meta" aria-label="达人身份信息">
            <div>
              <dt>平台</dt>
              <dd>{creator.platform}</dd>
            </div>
            <div>
              <dt>负责人</dt>
              <dd>{creator.owner}</dd>
            </div>
          </dl>

          <dl className="profile-facts" aria-label="达人合作概览">
            <div>
              <dt>合作</dt>
              <dd>{creator.collaborations} 次</dd>
            </div>
            <div>
              <dt>最近合作</dt>
              <dd>{creator.lastCollaboration}</dd>
            </div>
          </dl>
        </header>

        <section className="profile-value-section" aria-labelledby="value-title">
          <div className="profile-section-heading">
            <div>
              <p>At a glance</p>
              <h2 id="value-title">价值概览</h2>
            </div>
            <span>第一屏决策信息</span>
          </div>

          <div className="profile-value-grid">
            <article className="profile-value-card">
              <div className="profile-value-card__heading">
                <p>销售表现</p>
                <span>她能不能卖货？</span>
              </div>
              <strong>{creator.sales.revenue}</strong>
              <dl>
                <div>
                  <dt>累计订单</dt>
                  <dd>{creator.sales.orders}</dd>
                </div>
                <div>
                  <dt>平均 GMV</dt>
                  <dd>{creator.sales.averageRevenue}</dd>
                </div>
              </dl>
            </article>

            <article className="profile-value-card">
              <div className="profile-value-card__heading">
                <p>内容表现</p>
                <span>她为什么能卖？</span>
              </div>
              <strong>{creator.content.views}</strong>
              <dl>
                <div>
                  <dt>平均播放</dt>
                  <dd>{creator.content.averageViews}</dd>
                </div>
                <div>
                  <dt>互动表现</dt>
                  <dd>{creator.content.engagement}</dd>
                </div>
              </dl>
            </article>

            <article className="profile-value-card">
              <div className="profile-value-card__heading">
                <p>合作关系</p>
                <span>她好不好维护？</span>
              </div>
              <strong>{creator.collaborations} 次合作</strong>
              <dl>
                <div>
                  <dt>关系进展</dt>
                  <dd>{creator.relationship.repeatStatus}</dd>
                </div>
                <div>
                  <dt>最近联系</dt>
                  <dd>{creator.relationship.lastContact}</dd>
                </div>
              </dl>
              <p className="profile-value-card__footnote">
                {creator.relationship.response} · {creator.owner} 负责
              </p>
            </article>
          </div>
        </section>

        <section className="profile-current" aria-labelledby="current-title">
          <div className="profile-section-heading">
            <div>
              <p>In progress</p>
              <h2 id="current-title">当前合作</h2>
            </div>
            <span>{creator.currentCollaboration.status}</span>
          </div>

          <div className="profile-current__layout">
            <div className="profile-current__title">
              <p>正在推进</p>
              <h3>{creator.currentCollaboration.title}</h3>
              <span>{creator.currentCollaboration.product}</span>
            </div>

            <dl className="profile-current__progress">
              <div>
                <dt>当前节点</dt>
                <dd>{creator.currentCollaboration.currentStep}</dd>
              </div>
              <div className="profile-current__next">
                <dt>下一步</dt>
                <dd>{creator.currentCollaboration.nextStep}</dd>
              </div>
              <div>
                <dt>负责人</dt>
                <dd>{creator.currentCollaboration.owner}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="profile-history-block" aria-labelledby="history-title">
          <div className="profile-section-heading">
            <div>
              <p>Past collaborations</p>
              <h2 id="history-title">历史合作</h2>
            </div>
            <span>{creator.history.length} 条合作记录</span>
          </div>

          {creator.history.length > 0 ? (
            <div className="profile-history">
              {creator.history.map((collaboration, index) => (
                <Link
                  className="profile-history__item"
                  key={`${collaboration.title}-${index}`}
                  to={`/creator/${id}/collaboration/${index + 1}`}
                  state={sourceState?.from ? { from: sourceState.from } : undefined}
                  aria-label={`查看 ${collaboration.title} 的合作记录`}
                >
                  <span className="profile-history__index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="profile-history__name">
                    <h3>{collaboration.title}</h3>
                    <p>{collaboration.status}</p>
                  </div>
                  <div className="profile-history__gmv">
                    <span>GMV</span>
                    <strong>{collaboration.gmv}</strong>
                  </div>
                  <span className="profile-history__action">合作记录</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="profile-history__empty">首次合作发生后，记录会沉淀在这里。</p>
          )}
        </section>
      </section>
    </main>
  )
}

export default CreatorProfilePage
