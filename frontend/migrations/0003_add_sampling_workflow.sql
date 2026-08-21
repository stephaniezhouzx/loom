-- Sampling workflow: a creator has one identity record and can have many sample shipments.
ALTER TABLE creators
ADD COLUMN archive_status TEXT NOT NULL DEFAULT 'not_eligible'
CHECK (archive_status IN ('not_eligible', 'pending_review', 'approved', 'declined'));

ALTER TABLE creators
ADD COLUMN archive_confirmed_at TEXT;

ALTER TABLE creators
ADD COLUMN archive_confirmed_by_user_id TEXT REFERENCES users(id);

CREATE INDEX idx_creators_archive_status
ON creators(owner_user_id, archive_status)
WHERE archived_at IS NULL;

CREATE TABLE sample_shipments (
  id                  TEXT PRIMARY KEY,
  creator_id          TEXT NOT NULL REFERENCES creators(id),
  store               TEXT NOT NULL CHECK (store IN ('CRDC', 'FINE', 'NORA')),
  product             TEXT NOT NULL,
  contact_bd_name     TEXT NOT NULL,
  registered_at       TEXT NOT NULL,
  shipped_at          TEXT,
  received_at         TEXT,
  video_published_at  TEXT,
  video_count         INTEGER CHECK (video_count IS NULL OR video_count >= 0),
  workflow_stage      TEXT NOT NULL DEFAULT 'registered' CHECK (workflow_stage IN (
                        'registered', 'in_transit', 'delivery_issue', 'received',
                        'video_published', 'bd_follow_up', 'archive_review',
                        'archived', 'closed', 'cancelled'
                      )),
  notes               TEXT,
  status_updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_by_user_id  TEXT NOT NULL REFERENCES users(id),
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_samples_creator ON sample_shipments(creator_id, registered_at DESC);
CREATE INDEX idx_samples_stage ON sample_shipments(workflow_stage, status_updated_at);

ALTER TABLE tasks
ADD COLUMN sample_id TEXT REFERENCES sample_shipments(id);

CREATE INDEX idx_tasks_sample ON tasks(sample_id);

CREATE TABLE performance_snapshots (
  id                 TEXT PRIMARY KEY,
  sample_id          TEXT NOT NULL REFERENCES sample_shipments(id),
  creator_id         TEXT NOT NULL REFERENCES creators(id),
  window_type        TEXT NOT NULL CHECK (window_type IN ('7d', '30d', 'custom')),
  period_start       TEXT,
  period_end         TEXT,
  observed_at        TEXT NOT NULL,
  order_count        INTEGER NOT NULL CHECK (order_count >= 0),
  gmv                REAL NOT NULL CHECK (gmv >= 0),
  note               TEXT,
  checked_by_user_id TEXT NOT NULL REFERENCES users(id),
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (
    (window_type <> 'custom' AND period_start IS NULL AND period_end IS NULL)
    OR (window_type = 'custom' AND period_start IS NOT NULL AND period_end IS NOT NULL)
  )
);

CREATE INDEX idx_snapshots_sample ON performance_snapshots(sample_id, observed_at DESC);
CREATE INDEX idx_snapshots_creator ON performance_snapshots(creator_id, observed_at DESC);

CREATE TABLE sample_events (
  id                 TEXT PRIMARY KEY,
  sample_id          TEXT NOT NULL REFERENCES sample_shipments(id),
  event_type         TEXT NOT NULL CHECK (event_type IN (
                       'registered', 'shipped', 'received', 'video_published',
                       'performance_checked', 'bd_follow_up_completed',
                       'archive_requested', 'archive_approved', 'archive_declined',
                       'delivery_issue', 'cancelled'
                     )),
  occurred_at        TEXT NOT NULL,
  note               TEXT,
  created_by_user_id TEXT NOT NULL REFERENCES users(id),
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_sample_events_sample ON sample_events(sample_id, occurred_at DESC);
