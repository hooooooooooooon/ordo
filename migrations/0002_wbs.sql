-- WBS is a project breakdown, not a discipline classification.
CREATE TABLE wbs_nodes (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parent_id TEXT,
  code TEXT NOT NULL CHECK(length(trim(code)) BETWEEN 1 AND 64),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 300),
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE(project_id,id),
  UNIQUE(project_id,code),
  FOREIGN KEY(project_id,parent_id) REFERENCES wbs_nodes(project_id,id),
  CHECK(parent_id IS NULL OR parent_id<>id)
);
CREATE INDEX wbs_parent ON wbs_nodes(project_id,parent_id,sort_order);
CREATE TRIGGER wbs_no_cycle BEFORE UPDATE OF parent_id ON wbs_nodes
WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT,'WBS cycle') WHERE NEW.parent_id IN (
    WITH RECURSIVE subtree(id) AS (
      SELECT OLD.id
      UNION
      SELECT n.id FROM wbs_nodes n JOIN subtree s ON n.parent_id=s.id
      WHERE n.project_id=OLD.project_id
    ) SELECT id FROM subtree
  );
END;
CREATE TABLE activity_controls (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL PRIMARY KEY,
  wbs_id TEXT,
  activity_code TEXT NOT NULL CHECK(length(trim(activity_code)) BETWEEN 1 AND 80),
  UNIQUE(project_id,activity_code),
  FOREIGN KEY(project_id,activity_id) REFERENCES activities(project_id,id) ON DELETE CASCADE,
  FOREIGN KEY(project_id,wbs_id) REFERENCES wbs_nodes(project_id,id)
);
CREATE INDEX activity_wbs ON activity_controls(project_id,wbs_id);
INSERT INTO activity_controls(project_id,activity_id,activity_code)
SELECT project_id,id,'A-'||id FROM activities;
CREATE TRIGGER activity_controls_default AFTER INSERT ON activities
BEGIN
  INSERT INTO activity_controls(project_id,activity_id,activity_code)
  VALUES(NEW.project_id,NEW.id,'A-'||NEW.id);
END;
