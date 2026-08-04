import { useSyncExternalStore } from 'react'
import {
  creators as seedCreators,
  type CollaborationStage,
  type Creator,
  type CreatorCategory,
  type CreatorLevel,
  type FollowReason,
} from '../data/creators.ts'

/**
 * 达人数据的持久层。
 *
 * 单人使用场景下数据直接存在浏览器 localStorage 里，不需要服务器。
 * 所有读写都收拢在这个文件：之后换成真正的数据库，只替换这里的实现，
 * 页面调用的 useCreators / createCreator / updateCreator / removeCreator 不用动。
 */

const STORAGE_KEY = 'loom.creators.v1'

function read(): Creator[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Creator[]) : seedCreators
  } catch {
    // 读取或解析失败时退回种子数据，不让整页崩掉
    return seedCreators
  }
}

let snapshot = read()
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

function write(next: Creator[]) {
  snapshot = next

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // 无痕模式或空间不足时写入会失败，此时至少保住内存里的改动
  }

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

// 多个标签页之间保持同步
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      snapshot = read()
      notify()
    }
  })
}

function createId(name: string) {
  const slug = name
    .toLocaleLowerCase()
    .replace(/[^a-z0-9一-鿿]+/g, '-')
    .replace(/^-|-$/g, '')

  return `${slug}-${Date.now()}`
}

export type CreatorDraft = {
  name: string
  category: CreatorCategory
  tiktokUrl: string
  followReason: FollowReason
  followReasonDetail?: string
  notes?: string
}

export type CreatorEdit = CreatorDraft & {
  stage: CollaborationStage
  level: CreatorLevel | null
}

/** 读：订阅达人库，数据变化时组件自动重渲染。 */
export function useCreators() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** 读：按 id 取单个达人。 */
export function useCreator(id: string) {
  return useCreators().find((creator) => creator.id === id)
}

/** 增：新达人一律是「待合作 · 未评级」，合作发生后才评级。 */
export function createCreator(draft: CreatorDraft): Creator {
  const now = new Date().toISOString()
  const creator: Creator = {
    id: createId(draft.name),
    name: draft.name,
    level: null,
    stage: '待合作',
    category: draft.category,
    collaborations: 0,
    gmv: null,
    tiktokUrl: draft.tiktokUrl,
    followReason: draft.followReason,
    followReasonDetail: draft.followReasonDetail,
    notes: draft.notes,
    joinedAt: now,
    addedBy: 'Stephanie',
    lastActiveAt: now,
  }

  write([...snapshot, creator])

  return creator
}

/** 改：待合作的达人不评级，这条产品规则在写入时兜底。 */
export function updateCreator(id: string, patch: Partial<CreatorEdit>) {
  write(
    snapshot.map((creator) => {
      if (creator.id !== id) {
        return creator
      }

      const merged = { ...creator, ...patch, lastActiveAt: new Date().toISOString() }

      return merged.stage === '待合作' ? { ...merged, level: null } : merged
    }),
  )
}

/** 删 */
export function removeCreator(id: string) {
  write(snapshot.filter((creator) => creator.id !== id))
}

/** 清空本地改动，回到种子数据。 */
export function resetCreators() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // 忽略：下面仍然会把内存快照复位
  }

  snapshot = seedCreators
  notify()
}
