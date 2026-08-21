export type CreatorLevel = 'S' | 'A' | 'B' | 'C'
export type CollaborationStage = '待合作' | '初次合作' | '持续合作'
export type CreatorCategory = '框类' | '厨房用品'
export type CreatorStore = 'CRDC' | 'FINE' | 'NORA'
export type FollowReason =
  | '内容质量好'
  | '同类产品出单好'
  | '两者都有'
  | '其他'

export type Creator = {
  id: string
  name: string
  level: CreatorLevel | null
  stage: CollaborationStage
  category: CreatorCategory
  store: CreatorStore
  collaborations: number
  gmv: number | null
  latestOrderCount?: number | null
  latestWindowType?: '7d' | '30d' | 'custom' | null
  latestVerifiedAt?: string | null
  tiktokUrl: string
  whatsappPhone?: string
  followReason?: FollowReason
  followReasonDetail?: string
  notes?: string
  joinedAt: string
  addedBy: string
  isSessionAdded?: boolean
  lastActiveAt: string
}

export const creators: Creator[] = [
  {
    id: 'mia-chen',
    name: 'Mia Chen',
    level: 'S',
    stage: '持续合作',
    category: '框类',
    store: 'CRDC',
    collaborations: 8,
    gmv: 286400,
    tiktokUrl: 'https://www.tiktok.com/@mia.chen',
    joinedAt: '2026-03-12T10:00:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-30T16:20:00+08:00',
  },
  {
    id: 'nora-yu',
    name: 'Nora Yu',
    level: null,
    stage: '待合作',
    category: '厨房用品',
    store: 'NORA',
    collaborations: 0,
    gmv: null,
    tiktokUrl: 'https://www.tiktok.com/@nora.yu',
    joinedAt: '2026-07-27T10:45:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-27T10:45:00+08:00',
  },
  {
    id: 'ryan-wu',
    name: 'Ryan Wu',
    level: 'A',
    stage: '持续合作',
    category: '框类',
    store: 'FINE',
    collaborations: 6,
    gmv: 118900,
    tiktokUrl: 'https://www.tiktok.com/@ryan.wu',
    joinedAt: '2026-04-08T09:30:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-31T09:10:00+08:00',
  },
  {
    id: 'aiden-liu',
    name: 'Aiden Liu',
    level: 'A',
    stage: '初次合作',
    category: '框类',
    store: 'CRDC',
    collaborations: 1,
    gmv: 32800,
    tiktokUrl: 'https://www.tiktok.com/@aiden.liu',
    joinedAt: '2026-06-18T14:20:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-29T14:30:00+08:00',
  },
  {
    id: 'olivia-qin',
    name: 'Olivia Qin',
    level: null,
    stage: '待合作',
    category: '厨房用品',
    store: 'NORA',
    collaborations: 0,
    gmv: null,
    tiktokUrl: 'https://www.tiktok.com/@olivia.qin',
    joinedAt: '2026-07-24T18:05:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-24T18:05:00+08:00',
  },
  {
    id: 'sophie-lin',
    name: 'Sophie Lin',
    level: 'B',
    stage: '持续合作',
    category: '厨房用品',
    store: 'NORA',
    collaborations: 3,
    gmv: 52300,
    tiktokUrl: 'https://www.tiktok.com/@sophie.lin',
    joinedAt: '2026-05-20T11:00:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-28T11:15:00+08:00',
  },
  {
    id: 'leo-zhou',
    name: 'Leo Zhou',
    level: 'B',
    stage: '初次合作',
    category: '框类',
    store: 'FINE',
    collaborations: 1,
    gmv: 14600,
    tiktokUrl: 'https://www.tiktok.com/@leo.zhou',
    joinedAt: '2026-06-30T15:10:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-22T15:40:00+08:00',
  },
  {
    id: 'ella-fang',
    name: 'Ella Fang',
    level: null,
    stage: '待合作',
    category: '框类',
    store: 'CRDC',
    collaborations: 0,
    gmv: null,
    tiktokUrl: 'https://www.tiktok.com/@ella.fang',
    joinedAt: '2026-07-26T13:25:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-26T13:25:00+08:00',
  },
  {
    id: 'kai-song',
    name: 'Kai Song',
    level: 'C',
    stage: '初次合作',
    category: '框类',
    store: 'FINE',
    collaborations: 1,
    gmv: 8800,
    tiktokUrl: 'https://www.tiktok.com/@kai.song',
    joinedAt: '2026-07-02T09:00:00+08:00',
    addedBy: 'Stephanie',
    lastActiveAt: '2026-07-18T09:50:00+08:00',
  },
]
