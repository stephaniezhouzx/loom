-- A sample application accepted by Loom is one collaboration.
-- Keep sample_shipments as the physical history table while the product and API
-- expose a single collaboration workflow.

ALTER TABLE creators
ADD COLUMN avatar_url TEXT;

CREATE INDEX idx_samples_creator_stage
ON sample_shipments(creator_id, workflow_stage, registered_at DESC);
