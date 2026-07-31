import TodoCard from '../components/TodoCard.tsx'
import { todoItems } from '../data/todoItems.ts'

const relationshipStatuses = [
  '直播合作 · 筹备中',
  '样品寄送 · 已签收',
  '广告投放 · 待申请',
  '内容复盘 · 待确认',
]

const username = 'Stephanie'

function DashboardPage() {
  return (
    <main className="dashboard-page">
      <section className="dashboard-shell">
        <header className="dashboard-header">
          <div className="dashboard-brand">
            <div className="dashboard-brandbar">
              <div className="dashboard-logo" aria-hidden="true">
                <span className="dashboard-logo__dot"></span>
                <span className="dashboard-logo__text">Loom</span>
              </div>
              <p className="dashboard-greeting">Good morning, {username}</p>
            </div>

            <div className="dashboard-heading">
              <h1>Loom Dashboard</h1>
              <p>查看今日待办与达人协作状态</p>
            </div>
          </div>

          <div className="dashboard-actions">
            <button type="button" className="toolbar-button toolbar-button-primary">
              同步数据
            </button>
            <button type="button" className="toolbar-button toolbar-button-secondary">
              筛选
            </button>
          </div>
        </header>

        <section className="dashboard-section">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Today</p>
              <h2>今日关注</h2>
            </div>
            <span className="section-count">{todoItems.length} 项待跟进</span>
          </div>

          <div className="todo-list">
            {todoItems.map((item, index) => (
              <TodoCard
                key={`${item.influencerName}-${item.task}`}
                item={item}
                relationshipStatus={
                  relationshipStatuses[index % relationshipStatuses.length]
                }
              />
            ))}
          </div>
        </section>
      </section>
    </main>
  )
}

export default DashboardPage
