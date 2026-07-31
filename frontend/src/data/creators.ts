export type CreatorLevel = 'S' | 'A' | 'B' | 'C'
export type CollaborationStage = '待合作' | '初次合作' | '持续合作'
export type CreatorCategory = 'CRDC' | '厨具' | '其他'

export type Creator = {
  id: string
  name: string
  level: CreatorLevel
  stage: CollaborationStage
  category: CreatorCategory
  collaborations: number
  gmv: number
  lastActiveAt: string
}

export const creators: Creator[] = [
  {
    id: 'mia-chen',
    name: 'Mia Chen',
    level: 'S',
    stage: '持续合作',
    category: 'CRDC',
    collaborations: 8,
    gmv: 286400,
    lastActiveAt: '2026-07-30T16:20:00+08:00',
  },
  {
    id: 'nora-yu',
    name: 'Nora Yu',
    level: 'S',
    stage: '待合作',
    category: '厨具',
    collaborations: 0,
    gmv: 0,
    lastActiveAt: '2026-07-27T10:45:00+08:00',
  },
  {
    id: 'ryan-wu',
    name: 'Ryan Wu',
    level: 'A',
    stage: '持续合作',
    category: '其他',
    collaborations: 6,
    gmv: 118900,
    lastActiveAt: '2026-07-31T09:10:00+08:00',
  },
  {
    id: 'aiden-liu',
    name: 'Aiden Liu',
    level: 'A',
    stage: '初次合作',
    category: 'CRDC',
    collaborations: 1,
    gmv: 32800,
    lastActiveAt: '2026-07-29T14:30:00+08:00',
  },
  {
    id: 'olivia-qin',
    name: 'Olivia Qin',
    level: 'A',
    stage: '待合作',
    category: '厨具',
    collaborations: 0,
    gmv: 0,
    lastActiveAt: '2026-07-24T18:05:00+08:00',
  },
  {
    id: 'sophie-lin',
    name: 'Sophie Lin',
    level: 'B',
    stage: '持续合作',
    category: '厨具',
    collaborations: 3,
    gmv: 52300,
    lastActiveAt: '2026-07-28T11:15:00+08:00',
  },
  {
    id: 'leo-zhou',
    name: 'Leo Zhou',
    level: 'B',
    stage: '初次合作',
    category: '其他',
    collaborations: 1,
    gmv: 14600,
    lastActiveAt: '2026-07-22T15:40:00+08:00',
  },
  {
    id: 'ella-fang',
    name: 'Ella Fang',
    level: 'C',
    stage: '待合作',
    category: 'CRDC',
    collaborations: 0,
    gmv: 0,
    lastActiveAt: '2026-07-26T13:25:00+08:00',
  },
  {
    id: 'kai-song',
    name: 'Kai Song',
    level: 'C',
    stage: '初次合作',
    category: '其他',
    collaborations: 1,
    gmv: 8800,
    lastActiveAt: '2026-07-18T09:50:00+08:00',
  },
]
