import { useEffect, useRef, useState } from 'react'
import ExportButton from '../components/ExportButton.tsx'
import TodoCard from '../components/TodoCard.tsx'
import ListPagination from '../components/ListPagination.tsx'
import { exportCsv } from '../lib/csvExport.ts'
import { completeTask, refreshTasks, useTodayTasks } from '../lib/taskStore.ts'

const username = 'Stephanie'
const tasksPerPage = 50

function DashboardPage() {
  const todoItems = useTodayTasks()
  const [page, setPage] = useState(1)
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const listRef = useRef<HTMLElement | null>(null)
  const totalPages = Math.max(1, Math.ceil(todoItems.length / tasksPerPage))
  const currentPage = Math.min(page, totalPages)
  const firstTaskIndex = (currentPage - 1) * tasksPerPage
  const paginatedItems = todoItems.slice(firstTaskIndex, firstTaskIndex + tasksPerPage)

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    window.requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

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

        <section className="dashboard-section" ref={listRef}>
          <div className="section-heading">
            <div>
              <p className="section-kicker">Today</p>
              <h2>今日关注</h2>
            </div>
            <div className="section-heading__actions">
              <span className="section-count">{todoItems.length} 项待跟进</span>
              <ExportButton
                disabled={todoItems.length === 0}
                onExport={() =>
                  exportCsv('Loom_今日关注', todoItems, [
                    { header: '达人名称', value: (item) => item.influencerName },
                    { header: '达人等级', value: (item) => item.influencerLevel },
                    { header: '关系状态', value: (item) => item.relationshipStatus },
                    { header: '待办事项', value: (item) => item.task },
                    { header: '原因说明', value: (item) => item.reason },
                    { header: '负责人', value: (item) => item.owner },
                    { header: '达人编号', value: (item) => item.creatorId },
                    { header: '任务编号', value: (item) => item.id },
                  ])
                }
              />
            </div>
          </div>

          {error && <p role="alert">{error}</p>}

          <div className="todo-list">
            {paginatedItems.map((item) => (
              <TodoCard
                key={item.id}
                item={item}
                isCompleting={completingTaskId === item.id}
                onComplete={(taskId) => void handleComplete(taskId)}
              />
            ))}
          </div>
          <ListPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onChange={changePage}
            label="今日关注分页"
          />
        </section>
      </section>
    </main>
  )
}

export default DashboardPage
