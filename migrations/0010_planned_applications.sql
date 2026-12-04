CREATE TABLE planned_applications (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  source_revision INTEGER NOT NULL CHECK(source_revision >= 0),
  applied_revision INTEGER NOT NULL CHECK(applied_revision = source_revision + 1),
  created_at TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  UNIQUE(project_id, applied_revision)
);
CREATE TRIGGER planned_applications_immutable BEFORE UPDATE ON planned_applications
BEGIN
  SELECT RAISE(ABORT,'Planned application is immutable');
END;
