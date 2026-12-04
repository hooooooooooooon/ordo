CREATE TABLE forecast_applications (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  forecast_id TEXT NOT NULL,
  source_revision INTEGER NOT NULL CHECK(source_revision >= 0),
  applied_revision INTEGER NOT NULL CHECK(applied_revision = source_revision + 1),
  created_at TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  FOREIGN KEY(project_id,forecast_id) REFERENCES forecast_revisions(project_id,id) ON DELETE CASCADE
);
CREATE INDEX forecast_applications_project
  ON forecast_applications(project_id,applied_revision,id);
CREATE TRIGGER forecast_applications_immutable BEFORE UPDATE ON forecast_applications
BEGIN
  SELECT RAISE(ABORT,'Forecast application is immutable');
END;
