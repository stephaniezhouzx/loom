import { Link } from 'react-router-dom'

export type TodoItem = {
  id: string
  creatorId: string
  influencerName: string
  influencerLevel: string
  task: string
  reason: string
  owner: string
  relationshipStatus: string
}

type TodoCardProps = {
  item: TodoItem
  onComplete: (id: string) => void
  isCompleting?: boolean
}

const ownerTitles: Record<string, string> = {
  Yuna: 'Yuna · BD助理',
  Stephanie: 'Stephanie · BD负责人',
  Cynthia: 'Cynthia · BD',
  Leo: 'Leo · BD',
  Momo: 'Momo · BD',
  Iris: 'Iris · BD',
}

function TodoCard({ item, onComplete, isCompleting = false }: TodoCardProps) {
  const ownerDisplay = ownerTitles[item.owner] ?? `${item.owner} · BD`
  const levelTone = item.influencerLevel.slice(0, 1).toLowerCase()

  return (
    <article className="todo-card">
      <Link
        className="todo-card__card-link"
        to={`/creator/${item.creatorId}`}
        state={{ from: '/dashboard' }}
        aria-label={`查看 ${item.influencerName} 的达人详情`}
      />

      <div className="todo-card__identity">
        <div className="todo-card__avatar" aria-hidden="true">
          {item.influencerName.slice(0, 1)}
        </div>
        <div className="todo-card__identity-copy">
          <div className="todo-card__name-row">
            <h3>{item.influencerName}</h3>
            <span className={`todo-card__level todo-card__level--${levelTone}`}>
              {item.influencerLevel}
            </span>
          </div>
          <p className="todo-card__status">{item.relationshipStatus}</p>
        </div>
      </div>

      <div className="todo-card__content">
        <p className="todo-card__task">{item.task}</p>
        <p className="todo-card__reason">{item.reason}</p>
      </div>

      <div className="todo-card__footer">
        <p className="todo-card__owner">{ownerDisplay}</p>

        <div className="todo-card__actions">
          <button type="button" className="card-action card-action-secondary">
            联系达人
          </button>
          <button
            type="button"
            className="card-action card-action-primary"
            disabled={isCompleting}
            onClick={() => onComplete(item.id)}
          >
            {isCompleting ? '处理中' : '完成'}
          </button>
        </div>
      </div>
    </article>
  )
}

export default TodoCard
