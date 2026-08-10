import { useState } from 'react'
import TodoCard from '../components/TodoCard.tsx'
import { completeTask, refreshTasks, useTodayTasks } from '../lib/taskStore.ts'

const username = 'Stephanie'

function DashboardPage() {
  const todoItems = useTodayTasks()
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const handleComplete = async (taskId: string) => {
    setCompletingTaskId(taskId)
    setError('')

    try {
      await completeTask(taskId)
    } catch {
      setError('任务暂时无法完成，请稍后再试。')
    } finally {
      setCompletingTaskId(null)
    }
  }

  const handleRefresh = async () => {
    setError('')

    try {
      await refreshTasks()
    } catch {
      setError('暂时无法同步数据，请稍后再试。')
    }
  }

  return (
    <main className="dashboard-page">
      <section className="dashboard-shell">
        <header className="dashboard-header">
          <div className="dashboard-brand">
            <p className="dashboard-greeting">Good morning, {username}</p>

            <div className="dashboard-heading">
              <h1>Loom</h1>
              <p>查看今日待办与达人协作状态</p>
            </div>
          </div>

          <div className="dashboard-actions">
            <button
              type="button"
              className="toolbar-button toolbar-button-primary"
              onClick={() => void handleRefresh()}
            >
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

          {error && <p role="alert">{error}</p>}

          <div className="todo-list">
            {todoItems.map((item) => (
              <TodoCard
                key={item.id}
                item={item}
                isCompleting={completingTaskId === item.id}
                onComplete={(taskId) => void handleComplete(taskId)}
              />
            ))}
          </div>
        </section>
      </section>
    </main>
  )
}

export default DashboardPage
