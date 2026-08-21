import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  creators as seedCreators,
  type CollaborationStage,
  type Creator,
  type CreatorCategory,
  type CreatorLevel,
  type CreatorStore,
  type FollowReason,
} from '../data/creators.ts'
import { apiRequest } from './apiClient.ts'

type ApiCreator = {
  id: string
  name: string
  profileUrl: string
  whatsappPhone: string | null
  category: string
  store: CreatorStore
  relationshipStage: 'prospect' | 'first_collab' | 'ongoing'
  level: CreatorLevel | null
  followReason: 'content_quality' | 'similar_product_sales' | 'both' | 'other' | null
  followReasonDetail: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  latestOrderCount: number | null
  latestGmv: number | null
  latestWindowType: '7d' | '30d' | 'custom' | null
  latestVerifiedAt: string | null
  ownerName: string
  collaborationCount: number
}

type CreatorPayload = {
  name: string
  profileUrl: string
  whatsappPhone?: string
  category: CreatorCategory
  store: CreatorStore
  relationshipStage: ApiCreator['relationshipStage']
  level: CreatorLevel | null
  followReason: NonNullable<ApiCreator['followReason']>
  followReasonDetail?: string
  notes?: string
}

const stageLabels: Record<ApiCreator['relationshipStage'], CollaborationStage> = {
  prospect: '待合作',
  first_collab: '初次合作',
  ongoing: '持续合作',
}

const stageValues: Record<CollaborationStage, ApiCreator['relationshipStage']> = {
  待合作: 'prospect',
  初次合作: 'first_collab',
  持续合作: 'ongoing',
}

const followReasonLabels: Record<NonNullable<ApiCreator['followReason']>, FollowReason> = {
  content_quality: '内容质量好',
  similar_product_sales: '同类产品出单好',
  both: '两者都有',
  other: '其他',
}

const followReasonValues: Record<FollowReason, NonNullable<ApiCreator['followReason']>> = {
  内容质量好: 'content_quality',
  同类产品出单好: 'similar_product_sales',
  两者都有: 'both',
  其他: 'other',
}

function toCreator(record: ApiCreator): Creator {
  return {
    id: record.id,
    name: record.name,
    level: record.level,
    stage: stageLabels[record.relationshipStage],
    category: record.category as CreatorCategory,
    store: record.store,
    collaborations: Number(record.collaborationCount),
    gmv: record.latestGmv === null ? null : Number(record.latestGmv),
    latestOrderCount:
      record.latestOrderCount === null ? null : Number(record.latestOrderCount),
    latestWindowType: record.latestWindowType,
    latestVerifiedAt: record.latestVerifiedAt,
    tiktokUrl: record.profileUrl,
    whatsappPhone: record.whatsappPhone ?? undefined,
    followReason: record.followReason
      ? followReasonLabels[record.followReason]
      : undefined,
    followReasonDetail: record.followReasonDetail ?? undefined,
    notes: record.notes ?? undefined,
    joinedAt: record.createdAt,
    addedBy: record.ownerName,
    lastActiveAt: record.updatedAt,
  }
}

function toPayload(
  draft: CreatorDraft,
  stage: CollaborationStage,
  level: CreatorLevel | null,
): CreatorPayload {
  return {
    name: draft.name,
    profileUrl: draft.tiktokUrl,
    whatsappPhone: draft.whatsappPhone,
    category: draft.category,
    store: draft.store,
    relationshipStage: stageValues[stage],
    level: stage === '待合作' ? null : level,
    followReason: followReasonValues[draft.followReason],
    followReasonDetail: draft.followReasonDetail,
    notes: draft.notes,
  }
}

let snapshot = seedCreators
let isLoading = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

function write(next: Creator[]) {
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

export async function refreshCreators() {
  if (isLoading) return

  isLoading = true
  try {
    const response = await apiRequest<{ creators: ApiCreator[] }>('/api/creators')
    write(response.creators.map(toCreator))
  } finally {
    isLoading = false
  }
}

export type CreatorDraft = {
  name: string
  category: CreatorCategory
  store: CreatorStore
  tiktokUrl: string
  whatsappPhone?: string
  followReason: FollowReason
  followReasonDetail?: string
  notes?: string
}

export type CreatorEdit = CreatorDraft & {
  stage: CollaborationStage
  level: CreatorLevel | null
}

export function useCreators() {
  useEffect(() => {
    void refreshCreators().catch(() => undefined)
  }, [])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function useCreator(id: string) {
  const [state, setState] = useState<{
    creator: Creator | null
    isLoading: boolean
    hasError: boolean
  }>({ creator: null, isLoading: true, hasError: false })

  useEffect(() => {
    let isActive = true

    if (!id) {
      setState({ creator: null, isLoading: false, hasError: true })
      return () => {
        isActive = false
      }
    }

    setState({ creator: null, isLoading: true, hasError: false })

    void apiRequest<{ creator: ApiCreator }>(`/api/creators/${encodeURIComponent(id)}`)
      .then((response) => {
        if (!isActive) return
        setState({ creator: toCreator(response.creator), isLoading: false, hasError: false })
      })
      .catch(() => {
        if (!isActive) return
        setState({ creator: null, isLoading: false, hasError: true })
      })

    return () => {
      isActive = false
    }
  }, [id])

  return state
}

export async function createCreator(draft: CreatorDraft) {
  const response = await apiRequest<{ creator: ApiCreator }>('/api/creators', {
    method: 'POST',
    body: JSON.stringify(toPayload(draft, '待合作', null)),
  })
  const creator = toCreator(response.creator)

  write([creator, ...snapshot])
  return creator
}

export async function updateCreator(id: string, patch: Partial<CreatorEdit>) {
  const existing = snapshot.find((creator) => creator.id === id)
  if (!existing) return undefined

  const merged = { ...existing, ...patch }
  const response = await apiRequest<{ creator: ApiCreator }>(`/api/creators/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(
      toPayload(
        {
          name: merged.name,
          category: merged.category,
          store: merged.store,
          tiktokUrl: merged.tiktokUrl,
          whatsappPhone: merged.whatsappPhone,
          followReason: merged.followReason ?? '其他',
          followReasonDetail: merged.followReasonDetail,
          notes: merged.notes,
        },
        merged.stage,
        merged.level,
      ),
    ),
  })
  const creator = toCreator(response.creator)

  write(snapshot.map((item) => (item.id === id ? creator : item)))
  return creator
}

export async function removeCreator(id: string) {
  await apiRequest<void>(`/api/creators/${id}`, { method: 'DELETE' })
  write(snapshot.filter((creator) => creator.id !== id))
}

export function resetCreators() {
  void refreshCreators().catch(() => undefined)
}
