CREATE TABLE forecast_reversals (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL UNIQUE REFERENCES forecast_applications(id) ON DELETE CASCADE,
  source_revision INTEGER NOT NULL CHECK(source_revision >= 0),
  reversed_revision INTEGER NOT NULL CHECK(reversed_revision = source_revision + 1),
  created_at TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json))
);
CREATE INDEX forecast_reversals_project ON forecast_reversals(project_id,reversed_revision,id);
CREATE TRIGGER forecast_reversals_same_project BEFORE INSERT ON forecast_reversals
WHEN NOT EXISTS (
  SELECT 1 FROM forecast_applications
  WHERE id=NEW.application_id AND project_id=NEW.project_id AND applied_revision=NEW.source_revision
)
BEGIN
  SELECT RAISE(ABORT,'Forecast reversal application mismatch');
END;
CREATE TRIGGER forecast_reversals_immutable BEFORE UPDATE ON forecast_reversals
BEGIN
  SELECT RAISE(ABORT,'Forecast reversal is immutable');
END;
