import { useEffect, useSyncExternalStore } from 'react'
import type { TodoItem } from '../components/TodoCard.tsx'
import { todoItems as seedTodoItems } from '../data/todoItems.ts'
import { apiRequest } from './apiClient.ts'

type ApiTask = {
  id: string
  title: string
  description: string | null
  creatorId: string
  creatorName: string
  creatorLevel: string | null
  relationshipStage: 'prospect' | 'first_collab' | 'ongoing'
  ownerName: string
}

const relationshipLabels: Record<ApiTask['relationshipStage'], string> = {
  prospect: '待合作',
  first_collab: '首次合作',
  ongoing: '持续合作',
}

function toTodoItem(task: ApiTask): TodoItem {
  return {
    id: task.id,
    creatorId: task.creatorId,
    influencerName: task.creatorName,
    influencerLevel: task.creatorLevel ? `${task.creatorLevel}级` : '未评级',
    task: task.title,
    reason: task.description ?? '暂无补充说明',
    owner: task.ownerName,
    relationshipStatus: relationshipLabels[task.relationshipStage],
  }
}

let snapshot = seedTodoItems
let isLoading = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

function write(next: TodoItem[]) {
  snapshot = next
  notify()
}

function subscribe(listener: () => void) {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return snapshot
}

export async function refreshTasks() {
  if (isLoading) return

  isLoading = true
  try {
    const response = await apiRequest<{ tasks: ApiTask[] }>('/api/tasks/today')
    write(response.tasks.map(toTodoItem))
  } finally {
    isLoading = false
  }
}

export function useTodayTasks() {
  useEffect(() => {
    void refreshTasks().catch(() => undefined)
  }, [])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export async function completeTask(id: string) {
  await apiRequest<void>(`/api/tasks/${id}/complete`, { method: 'POST' })
  write(snapshot.filter((task) => task.id !== id))
}
