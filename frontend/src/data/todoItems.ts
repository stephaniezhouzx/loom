import type { TodoItem } from '../components/TodoCard.tsx'

export const todoItems: TodoItem[] = [
  {
    id: 'mia-chen-todo',
    creatorId: 'mia-chen',
    influencerName: 'Mia Chen',
    influencerLevel: 'S级',
    task: '确认直播排期与脚本版本',
    reason: '直播脚本在昨日复审后新增品牌口径，需要二次确认。',
    owner: 'Yuna',
    relationshipStatus: '持续合作',
  },
  {
    id: 'aiden-liu-todo',
    creatorId: 'aiden-liu',
    influencerName: 'Aiden Liu',
    influencerLevel: 'A级',
    task: '补充短视频素材交付说明',
    reason: '剪辑团队反馈素材命名不统一，影响今日上线节奏。',
    owner: 'Leo',
    relationshipStatus: '首次合作',
  },
  {
    id: 'sophie-lin-todo',
    creatorId: 'sophie-lin',
    influencerName: 'Sophie Lin',
    influencerLevel: 'B级',
    task: '跟进报价单签回状态',
    reason: '合作排期已锁定，但商务合同尚未完成最终确认。',
    owner: 'Momo',
    relationshipStatus: '持续合作',
  },
  {
    id: 'ryan-wu-todo',
    creatorId: 'ryan-wu',
    influencerName: 'Ryan Wu',
    influencerLevel: 'A级',
    task: '同步投放复盘结论',
    reason: '本周数据波动较大，需要统一下一轮内容优化方向。',
    owner: 'Iris',
    relationshipStatus: '持续合作',
  },
]
