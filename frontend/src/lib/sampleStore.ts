import { useEffect, useSyncExternalStore } from 'react'
import { apiRequest } from './apiClient.ts'

export type SampleWorkflowStage =
  | 'registered'
  | 'in_transit'
  | 'delivery_issue'
  | 'received'
  | 'video_published'
  | 'bd_follow_up'
  | 'archive_review'
  | 'archived'
  | 'closed'
  | 'cancelled'

export type SnapshotWindow = '7d' | '30d' | 'custom'

export type SampleRecord = {
  id: string
  creatorId: string
  collaborationNumber: number
  creatorUsername: string
  creatorName: string
  creatorProfileUrl: string
  creatorAvatarUrl: string | null
  creatorCategory: '框类' | '厨房用品'
  store: 'CRDC' | 'FINE' | 'NORA'
  product: string
  contactBdName: string
  registeredAt: string
  shippedAt: string | null
  receivedAt: string | null
  videoPublishedAt: string | null
  videoCount: number | null
  workflowStage: SampleWorkflowStage
  notes: string | null
  statusUpdatedAt: string
  latestOrderCount: number | null
  latestGmv: number | null
  latestWindowType: SnapshotWindow | null
  latestVerifiedAt: string | null
  archiveStatus: 'not_eligible' | 'pending_review' | 'approved' | 'declined'
}

export type SampleDraft = {
  creatorUsername: string
  creatorName?: string
  creatorProfileUrl?: string
  creatorAvatarUrl?: string
  category?: '框类' | '厨房用品'
  store: 'CRDC' | 'FINE' | 'NORA'
  product: string
  contactBdName: string
  registeredAt: string
  notes?: string
}

export type SampleAction =
  | {
      action:
        | 'mark_shipped'
        | 'mark_received'
        | 'mark_delivery_issue'
        | 'resend_sample'
        | 'close_collaboration'
      date: string
      note?: string
    }
  | {
      action: 'approve_archive'
      date: string
      level: 'S' | 'A' | 'B' | 'C'
    }
  | {
      action: 'mark_video_published'
      date: string
      videoCount?: number
    }
  | {
      action: 'record_snapshot'
      date: string
      windowType: SnapshotWindow
      orderCount: number
      gmv: number
      periodStart?: string
      periodEnd?: string
      note?: string
    }
  | {
      action: 'complete_bd_follow_up'
      date: string
    }

let snapshot: SampleRecord[] = []
let isLoading = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

function write(next: SampleRecord[]) {
  snapshot = next
  notify()
}

function subscribe(listener: () => void) {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}

export async function refreshSamples() {
  if (isLoading) return

  isLoading = true
  try {
    const response = await apiRequest<{ samples: SampleRecord[] }>('/api/samples')
    write(response.samples)
  } finally {
    isLoading = false
  }
}

export function useSamples() {
  useEffect(() => {
    void refreshSamples().catch(() => undefined)
  }, [])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export async function createSample(draft: SampleDraft) {
  const response = await apiRequest<{ sample: SampleRecord }>('/api/samples', {
    method: 'POST',
    body: JSON.stringify(draft),
  })

  write([response.sample, ...snapshot])
  return response.sample
}

export async function performSampleAction(id: string, action: SampleAction) {
  const response = await apiRequest<{ sample: SampleRecord }>(
    `/api/samples/${id}/actions`,
    {
      method: 'POST',
      body: JSON.stringify(action),
    },
  )

  write(snapshot.map((sample) => (sample.id === id ? response.sample : sample)))
  return response.sample
}
