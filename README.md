# Loom

> Creator Relationship Management System

Loom 是一个面向 TikTok BD 团队的达人关系管理工具。

它的目标不是替代 Excel，而是帮助 BD 将分散的达人信息、合作记录、销售表现和日常跟进任务沉淀为长期可经营的达人资产。

---

## Product Vision

在 TikTok 达人合作中，真正有价值的不是一次合作，而是长期建立和维护高价值达人关系。

Loom 希望解决：

- 达人信息分散在 Excel、聊天记录、TikTok 后台中
- BD 容易遗漏跟进节点
- 优质达人无法沉淀为团队资产
- 合作数据无法帮助判断达人价值

通过 Loom，BD 可以：

发现达人 → 建立关系 → 推进合作 → 记录结果 → 判断价值 → 长期维护

---

## Core Concept

Loom 的核心理念：

> Relationship first, data driven.

达人不是一次性的推广资源，而是长期合作资产。

系统围绕五个核心模块：

```text
达人基本信息
      ↓
本次合作
      ↓
销售表现
      ↓
内容表现
      ↓
历史合作
```

---

## Main Features

### 1. Dashboard

今日工作台。

帮助 BD 每天快速知道：

- 今天有哪些达人需要处理
- 哪些事情最重要
- 当前合作推进状态

核心设计：

- 只展示今日待办
- 点击完成即可关闭任务
- 根据紧急程度和达人价值排序

排序逻辑：

```text
紧急 + S级达人
      ↓
紧急 + A级达人
      ↓
普通 + S级达人
      ↓
其他
```

---

### 2. Creator Archive

达人资产库。

用于沉淀所有值得关注的达人。

达人状态：

```text
待合作
  ↓
首次合作
  ↓
持续合作
  ↓
S / A / B / C 等级
```

重要原则：

未产生合作数据的达人不评级。

待合作达人：

- 不显示等级
- 不计算 GMV
- 不参与价值排序

只有真实合作后，根据商业表现和关系质量进行评级。

---

### 3. Creator Profile

达人详情页。

用于查看单个达人的完整合作历史。

信息结构：

```text
达人身份
  ↓
销售表现
  ↓
内容表现
  ↓
当前合作
  ↓
历史合作
```

核心目标：

打开达人页面后，BD 可以快速回答：

- 这个达人值不值得维护？
- 她为什么能产生价值？
- 下一步应该做什么？

---

## Creator Rating

达人等级体系：

```text
S
A
B
C
```

评级原则：

> 商业价值为主，关系质量为辅。

主要参考：

### 商业价值

- GMV
- 订单量
- 合作稳定性

### 关系质量

- 回复情况
- 配合程度
- 二次合作意愿

辅助参考：

- 播放量
- 互动率
- 内容质量

但播放量不会作为主要评级依据。

因为：

高播放 ≠ 高销售价值

---

## Design Philosophy

Loom UI 设计方向：

- Apple 产品美学
- Claude 风格
- 温柔米白色调
- 克制、优雅、低噪音

设计原则：

> 如无必要，勿增实体。

避免：

- 复杂后台风格
- 过多字段
- 信息堆叠
- 无意义的数据展示

强调：

- 信息层级
- 空间感
- 快速决策

---

## Tech Stack

Current:

Frontend:

- React
- TypeScript
- Vite

Routing:

- React Router

Development:

- Git
- Codex assisted development

Future:

Backend:

- Database
- API integration
- TikTok data connection
- AI assistant

---

## Project Structure

```text
loom
├── frontend
│   └── src
│       ├── components
│       ├── pages
│       ├── layouts
│       └── data
├── backend
├── database
└── README.md
```

---

## Development Status

### Completed

✅ Loom Dashboard

- 今日待办展示
- 达人任务卡片
- 达人详情入口

✅ Creator Archive

- 达人列表
- 搜索
- 筛选
- 添加达人

✅ Creator Profile

- 达人信息展示
- 当前合作
- 销售表现
- 内容表现
- 历史合作

---

### In Progress

- 数据库设计
- 达人数据持久化
- 合作记录系统
- 自动任务生成

---

## Future Roadmap

### V1

完成 BD 基础工作流：

- 达人资产管理
- 合作记录
- 待办提醒

### V2

数据连接：

- TikTok Shop
- GMV 同步
- 视频表现同步

### V3

AI Assistant：

帮助 BD：

- 自动总结达人
- 推荐下一步动作
- 判断达人价值
- 生成沟通建议

---

## Philosophy

Loom is built around one belief:

> The best BD teams do not just find creators.<br>
> They build creator relationships.
