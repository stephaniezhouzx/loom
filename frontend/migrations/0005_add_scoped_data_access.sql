CREATE TABLE user_data_access (
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  can_edit      INTEGER NOT NULL DEFAULT 0 CHECK (can_edit IN (0, 1)),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, owner_user_id),
  CHECK (user_id <> owner_user_id)
);

CREATE INDEX idx_user_data_access_owner
  ON user_data_access(owner_user_id, user_id);
