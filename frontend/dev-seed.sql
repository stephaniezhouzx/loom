-- Local-only test user. Run this against Wrangler's local D1 database only.
INSERT OR IGNORE INTO users (id, name, email, role)
VALUES ('loom-dev-user', 'Loom Developer', 'dev@loom.local', 'lead');
