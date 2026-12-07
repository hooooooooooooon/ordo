CREATE TABLE bod_definition_versions(
  definition_key TEXT NOT NULL,
  version INTEGER NOT NULL CHECK(version>=1),
  definition_json TEXT NOT NULL CHECK(json_valid(definition_json)),
  PRIMARY KEY(definition_key,version)
);
CREATE TRIGGER bod_definition_immutable_update BEFORE UPDATE ON bod_definition_versions
BEGIN SELECT RAISE(ABORT,'BoD definition versions are immutable'); END;
CREATE TRIGGER bod_definition_immutable_delete BEFORE DELETE ON bod_definition_versions
BEGIN SELECT RAISE(ABORT,'BoD definition versions are immutable'); END;
CREATE UNIQUE INDEX bod_project_identity ON bod(project_id,id);
CREATE TABLE bod_bindings(
  project_id TEXT NOT NULL,
  bod_id TEXT NOT NULL,
  definition_key TEXT NOT NULL,
  version INTEGER NOT NULL CHECK(version>=1),
  PRIMARY KEY(project_id,bod_id),
  UNIQUE(project_id,definition_key),
  FOREIGN KEY(project_id,bod_id) REFERENCES bod(project_id,id) ON DELETE CASCADE,
  FOREIGN KEY(definition_key,version) REFERENCES bod_definition_versions(definition_key,version)
);
