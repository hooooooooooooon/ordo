CREATE TABLE planned_reversals (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL UNIQUE REFERENCES planned_applications(id) ON DELETE CASCADE,
  source_revision INTEGER NOT NULL CHECK(source_revision >= 0),
  reversed_revision INTEGER NOT NULL CHECK(reversed_revision = source_revision + 1),
  created_at TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json))
);
CREATE INDEX planned_reversals_project ON planned_reversals(project_id,reversed_revision,id);
CREATE TRIGGER planned_reversals_same_project BEFORE INSERT ON planned_reversals
WHEN NOT EXISTS (
  SELECT 1 FROM planned_applications
  WHERE id=NEW.application_id AND project_id=NEW.project_id AND applied_revision=NEW.source_revision
)
BEGIN
  SELECT RAISE(ABORT,'Planned reversal application mismatch');
END;
CREATE TRIGGER planned_reversals_immutable BEFORE UPDATE ON planned_reversals
BEGIN
  SELECT RAISE(ABORT,'Planned reversal is immutable');
END;
