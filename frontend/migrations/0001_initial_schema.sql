-- Loom V1 第一阶段 schema
-- 对应 database/Loom V1 Database Schema 优化版.docx 第七节的第一阶段：
-- users / creators / collaborations / tasks / relationship_events，
-- 打通「达人入库 → 合作推进 → 今日待办 → 任务完成」四条最小闭环。
-- contents 和 creator_snapshots 属于第二阶段，不在本次迁移里。
--
-- 设计文档写的是 Postgres 类型，D1 是 SQLite，按以下方式落地：
--   uuid        → TEXT，由 worker 用 crypto.randomUUID() 生成
--   timestamptz → TEXT，ISO-8601 UTC 字符串（'2026-08-07T03:14:15.926Z'）
--   date        → TEXT，'YYYY-MM-DD'
--   enum        → TEXT + CHECK 约束
--   boolean     → INTEGER 0/1
-- 状态一律存稳定的英文代码，中文文案由前端映射（设计文档第五节）。
--
-- 外键：D1 默认就对所有查询和迁移强制外键约束，等价于每个事务都设了
-- PRAGMA foreign_keys = on，不需要在这里再写一遍（PRAGMA 是连接级的，
-- 写进迁移文件也不会持久化）。需要临时放宽时用 PRAGMA defer_foreign_keys = on。

-- 1. users --------------------------------------------------------------
-- 负责人、任务执行人、操作人的唯一来源。不做物理删除，用 is_active 停用。
CREATE TABLE users (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  role       TEXT NOT NULL CHECK (role IN ('lead', 'bd', 'assistant')),
  is_active  INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 2. creators -----------------------------------------------------------
-- 达人身份、归属和关系状态。不存合作次数 / 累计 GMV 这类可聚合出来的指标。
CREATE TABLE creators (
  id                   TEXT PRIMARY KEY,
  platform             TEXT NOT NULL DEFAULT 'tiktok' CHECK (platform IN ('tiktok')),
  username             TEXT NOT NULL,
  name                 TEXT NOT NULL,
  profile_url          TEXT NOT NULL,
  category             TEXT NOT NULL,
  relationship_stage   TEXT NOT NULL CHECK (relationship_stage IN ('prospect', 'first_collab', 'ongoing')),
  level                TEXT CHECK (level IN ('S', 'A', 'B', 'C')),
  owner_user_id        TEXT NOT NULL REFERENCES users(id),
  follow_reason        TEXT CHECK (follow_reason IN ('content_quality', 'similar_product_sales', 'both', 'other')),
  follow_reason_detail TEXT,
  notes                TEXT,
  created_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  archived_at          TEXT,

  -- 同一个达人不允许重复入库
  UNIQUE (platform, username),

  -- 产品规则：未产生合作数据的达人不评级
  CHECK (relationship_stage <> 'prospect' OR level IS NULL)
);

CREATE INDEX idx_creators_owner ON creators(owner_user_id);
CREATE INDEX idx_creators_stage ON creators(relationship_stage);
-- 达人库列表只看未归档的
CREATE INDEX idx_creators_active ON creators(updated_at) WHERE archived_at IS NULL;

-- 3. collaborations -----------------------------------------------------
-- 一次明确的合作机会或已发生合作，是内容、任务和结果的主实体。
CREATE TABLE collaborations (
  id                TEXT PRIMARY KEY,
  creator_id        TEXT NOT NULL REFERENCES creators(id),
  title             TEXT NOT NULL,
  product           TEXT NOT NULL,
  stage             TEXT NOT NULL CHECK (stage IN ('pending', 'processing', 'waiting_publish', 'completed', 'failed')),
  next_action       TEXT,
  owner_user_id     TEXT NOT NULL REFERENCES users(id),
  start_date        TEXT,
  end_date          TEXT,
  status_updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  completed_at      TEXT,
  failure_reason    TEXT,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_collaborations_creator ON collaborations(creator_id);
CREATE INDEX idx_collaborations_stage ON collaborations(stage);
CREATE INDEX idx_collaborations_owner ON collaborations(owner_user_id);

-- 4. tasks --------------------------------------------------------------
-- Dashboard 今日待办的唯一数据源。可由合作流程自动生成，也可手动创建。
CREATE TABLE tasks (
  id                  TEXT PRIMARY KEY,
  creator_id          TEXT NOT NULL REFERENCES creators(id),
  collaboration_id    TEXT REFERENCES collaborations(id),
  task_type           TEXT NOT NULL CHECK (task_type IN ('follow_up', 'shipping', 'publish', 'review', 'contact')),
  title               TEXT NOT NULL,
  description         TEXT,
  assigned_to_user_id TEXT NOT NULL REFERENCES users(id),
  due_at              TEXT NOT NULL,
  priority            INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),  -- 1 高 / 2 中 / 3 低
  status              TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'cancelled')),
  source              TEXT NOT NULL CHECK (source IN ('manual', 'workflow_rule', 'sync')),
  completed_at        TEXT,
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Dashboard 主查询：当前用户 + status=open + due_at 在今日或已逾期
CREATE INDEX idx_tasks_dashboard ON tasks(assigned_to_user_id, status, due_at);
CREATE INDEX idx_tasks_creator ON tasks(creator_id);
CREATE INDEX idx_tasks_collaboration ON tasks(collaboration_id);

-- 5. relationship_events ------------------------------------------------
-- 不可变的合作时间线和关系事实。与「待办」是两回事，不要混用：
-- 待办有状态、会被完成；事件只记录「发生过什么」。
CREATE TABLE relationship_events (
  id                 TEXT PRIMARY KEY,
  creator_id         TEXT NOT NULL REFERENCES creators(id),
  collaboration_id   TEXT REFERENCES collaborations(id),
  -- 这组取值来自设计文档，后续要加新事件类型需要一次新的迁移
  event_type         TEXT NOT NULL CHECK (event_type IN (
                       'sample_sent', 'delivered', 'guide_sent', 'ad_code_requested', 'review_done'
                     )),
  occurred_at        TEXT NOT NULL,
  note               TEXT,
  created_by_user_id TEXT NOT NULL REFERENCES users(id),
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_events_creator ON relationship_events(creator_id, occurred_at);
CREATE INDEX idx_events_collaboration ON relationship_events(collaboration_id);
