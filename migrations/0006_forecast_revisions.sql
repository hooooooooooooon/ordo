CREATE TABLE forecast_revisions (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 300),
  source_revision INTEGER NOT NULL CHECK(source_revision >= 0),
  created_at TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  UNIQUE(project_id,id)
);
CREATE INDEX forecast_revisions_project
  ON forecast_revisions(project_id,created_at,id);
CREATE TRIGGER forecast_revisions_immutable BEFORE UPDATE ON forecast_revisions
BEGIN
  SELECT RAISE(ABORT,'Forecast revision is immutable');
END;
