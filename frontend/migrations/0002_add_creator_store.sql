-- Store the creator's primary business store for filtering and future entries.
ALTER TABLE creators
ADD COLUMN store TEXT CHECK (store IN ('CRDC', 'FINE', 'NORA'));

CREATE INDEX idx_creators_store ON creators(store);
