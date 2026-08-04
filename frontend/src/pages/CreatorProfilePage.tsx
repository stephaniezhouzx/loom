import { Link, useParams } from 'react-router-dom'
import { useCreator } from '../lib/creatorStore.ts'
import type { Creator, CreatorCategory } from '../data/creators.ts'
import './CreatorProfilePage.css'

type CreatorProfile = {
  name: string
  level: string
  platform: string
  collaborations: number
  lastCollaboration: string
  currentCollaboration: {
    title: string
    status: string
    detail: string
  }
  sales: {
    revenue: string
    orders: string
  }
  content: {
    views: string
    engagement: string
  }
  history: string[]
}

const creatorProfiles: Record<string, CreatorProfile> = {
  'mia-chen': {
    name: 'Mia Chen',
    level: 'S级',
    platform: '抖音',
    collaborations: 8,
    lastCollaboration: '2026年7月18日',
    currentCollaboration: {
      title: '夏季新品直播合作',
      status: '筹备中',
      detail: '正在确认直播排期与最终脚本版本。',
    },
    sales: {
      revenue: '¥286,400',
      orders: '3,218',
    },
    content: {
      views: '128.6万',
      engagement: '8.4%',
    },
    history: ['夏季新品直播', '春季品牌挚友内容', '年度大促专场'],
  },
  'aiden-liu': {
    name: 'Aiden Liu',
    level: 'A级',
    platform: '小红书',
    collaborations: 5,
    lastCollaboration: '2026年7月12日',
    currentCollaboration: {
      title: '新品短视频合作',
      status: '素材制作中',
      detail: '正在补充短视频素材交付说明。',
    },
    sales: {
      revenue: '¥96,800',
      orders: '1,046',
    },
    content: {
      views: '62.4万',
      engagement: '7.1%',
    },
    history: ['新品开箱内容', '春日种草笔记', '品牌体验官合作'],
  },
  'sophie-lin': {
    name: 'Sophie Lin',
    level: 'B级',
    platform: '抖音',
    collaborations: 3,
    lastCollaboration: '2026年6月28日',
    currentCollaboration: {
      title: '秋季内容合作',
      status: '商务确认中',
      detail: '合作排期已锁定，等待报价单签回。',
    },
    sales: {
      revenue: '¥52,300',
      orders: '618',
    },
    content: {
      views: '34.8万',
      engagement: '6.6%',
    },
    history: ['夏日生活方式短片', '新品预热内容', '品牌寄样合作'],
  },
  'ryan-wu': {
    name: 'Ryan Wu',
    level: 'A级',
    platform: '视频号',
    collaborations: 6,
    lastCollaboration: '2026年7月20日',
    currentCollaboration: {
      title: '品牌内容投放',
      status: '复盘中',
      detail: '正在同步本周投放表现与下一轮优化方向。',
    },
    sales: {
      revenue: '¥118,900',
      orders: '1,392',
    },
    content: {
      views: '78.2万',
      engagement: '7.8%',
    },
    history: ['品牌故事短片', '618内容投放', '春季新品合作'],
  },
}

const fallbackProfile = creatorProfiles['mia-chen']

const categoryPlatforms: Record<CreatorCategory, string> = {
  CRDC: '抖音',
  厨具: '小红书',
  其他: '视频号',
}

const profileDateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

const profileCurrencyFormatter = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0,
})

function createArchiveProfile(record: Creator): CreatorProfile {
  const isProspect = record.stage === '待合作'

  return {
    name: record.name,
    level: record.level ? `${record.level}级` : '未评级',
    platform: categoryPlatforms[record.category],
    collaborations: record.collaborations,
    lastCollaboration: profileDateFormatter.format(
      new Date(record.lastActiveAt),
    ),
    currentCollaboration: {
      title: isProspect ? '达人关系开发' : '长期合作关系维护',
      status: record.stage,
      detail: isProspect
        ? '已完成 BD 潜力判断，等待进入正式合作沟通。'
        : '持续记录沟通与合作进展，为下一次协作沉淀关系基础。',
    },
    sales: {
      revenue:
        record.gmv === null ? '—' : profileCurrencyFormatter.format(record.gmv),
      orders: '—',
    },
    content: {
      views: '—',
      engagement: '—',
    },
    history: isProspect
      ? ['BD 潜力评估完成']
      : Array.from(
          { length: Math.min(record.collaborations, 3) },
          (_, index) => `历史合作 ${String(index + 1).padStart(2, '0')}`,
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
    platform: archive.platform,
    collaborations: archive.collaborations,
    lastCollaboration: archive.lastCollaboration,
    currentCollaboration: {
      ...mock.currentCollaboration,
      status: archive.currentCollaboration.status,
    },
    sales: {
      ...mock.sales,
      revenue: archive.sales.revenue,
    },
  }
}

function CreatorProfilePage() {
  const { id = '' } = useParams()
  const record = useCreator(id)
  const creator = record
    ? mergeProfile(createArchiveProfile(record), creatorProfiles[id])
    : (creatorProfiles[id] ?? fallbackProfile)

  return (
    <main className="profile-page">
      <section className="profile-shell">
        <nav className="profile-nav" aria-label="达人档案导航">
          <Link className="profile-back-link" to="/dashboard">
            <span aria-hidden="true">←</span>
            返回关系工作台
          </Link>
        </nav>

        <header className="profile-identity">
          <div className="profile-avatar" aria-hidden="true">
            {creator.name.slice(0, 1)}
          </div>

          <div className="profile-intro">
            <p className="profile-eyebrow">Priority creator relationship</p>
            <div className="profile-title-row">
              <h1>{creator.name}</h1>
              <span className="profile-level">{creator.level}</span>
            </div>
            <p className="profile-summary">
              在 {creator.platform} 持续建立稳定合作，以长期理解和共同成长推进品牌表达。
            </p>
          </div>

          <dl className="profile-facts" aria-label="达人合作概览">
            <div>
              <dt>主要平台</dt>
              <dd>{creator.platform}</dd>
            </div>
            <div>
              <dt>合作次数</dt>
              <dd>{creator.collaborations} 次</dd>
            </div>
            <div>
              <dt>最近合作</dt>
              <dd>{creator.lastCollaboration}</dd>
            </div>
          </dl>

          <div className="profile-relationship-state">
            <span>{creator.currentCollaboration.status}</span>
            <p>Relationship active</p>
          </div>
        </header>

        <div className="profile-desktop-grid">
          <section className="profile-relationship-column">
            <div className="profile-current">
              <div className="profile-section-heading">
                <div>
                  <p>Current partnership</p>
                  <h2>当前合作</h2>
                </div>
                <span>{creator.currentCollaboration.status}</span>
              </div>
              <h3>{creator.currentCollaboration.title}</h3>
              <p className="profile-current__detail">
                {creator.currentCollaboration.detail}
              </p>
              <p className="profile-current__context">
                第 {creator.collaborations + 1} 次关系推进
                <span aria-hidden="true"></span>
                重点是延续合作默契，而不只是完成一次交付
              </p>
            </div>

            <div className="profile-history-block">
              <div className="profile-section-heading">
                <div>
                  <p>Shared history</p>
                  <h2>历史合作</h2>
                </div>
                <span>{creator.history.length} 段共同经历</span>
              </div>

              <div className="profile-history">
                {creator.history.map((collaboration, index) => (
                  <article className="profile-history__item" key={collaboration}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <h3>{collaboration}</h3>
                      <p>已完成 · 关系持续沉淀</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <aside className="profile-insights-column">
            <section className="profile-insight-section">
              <div className="profile-section-heading">
                <div>
                  <p>Relationship value</p>
                  <h2>合作价值</h2>
                </div>
              </div>

              <dl className="profile-metrics">
                <div>
                  <dt>合作销售额</dt>
                  <dd>{creator.sales.revenue}</dd>
                </div>
                <div>
                  <dt>带动订单</dt>
                  <dd>{creator.sales.orders}</dd>
                </div>
              </dl>
              <p className="profile-insight-note">
                记录双方长期投入共同创造的商业价值。
              </p>
            </section>

            <section className="profile-insight-section profile-content-insight">
              <div className="profile-section-heading">
                <div>
                  <p>Content performance</p>
                  <h2>内容表现</h2>
                </div>
              </div>

              <dl className="profile-metrics">
                <div>
                  <dt>累计观看</dt>
                  <dd>{creator.content.views}</dd>
                </div>
                <div>
                  <dt>互动率</dt>
                  <dd>{creator.content.engagement}</dd>
                </div>
              </dl>
              <p className="profile-insight-note">
                内容持续触达受众，也为下一次合作提供判断依据。
              </p>
            </section>

            <footer className="profile-insights-footer">
              <span>Last collaboration</span>
              {creator.lastCollaboration}
            </footer>
          </aside>
        </div>
      </section>
    </main>
  )
}

export default CreatorProfilePage
