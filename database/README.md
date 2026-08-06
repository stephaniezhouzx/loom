# Database

此目录用于保存 Loom 的数据库设计、迁移文件与数据库相关的运行说明。

当前阶段仅完成 V1 数据库设计，尚未接入数据库服务、ORM 或迁移脚本。

## 设计文档

- `Loom V1 Database Schema 优化版.docx`：面向 Dashboard、达人库与合作管理的 V1 优化数据模型，包含表结构、关系、约束、Dashboard 查询路径、前端迁移要点与实施优先级。

## 后续落地顺序

1. 确认数据库产品、GMV 归因窗口与 GPM 业务定义。
2. 建立迁移脚本，优先实现 `users`、`creators`、`collaborations`、`tasks` 与 `relationship_events`。
3. 接入 `contents`、`creator_snapshots` 和前端 API。
