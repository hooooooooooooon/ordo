CREATE TABLE library_versions (
  template_key TEXT NOT NULL,
  version INTEGER NOT NULL CHECK(version >= 1),
  source_kind TEXT NOT NULL CHECK(source_kind IN ('standard','user')),
  group_name TEXT NOT NULL,
  section TEXT NOT NULL,
  title TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json)),
  PRIMARY KEY(template_key, version)
);
INSERT INTO library_versions(template_key,version,source_kind,group_name,section,title)
SELECT template_key,version,'standard',group_name,section,title FROM template_items;

ALTER TABLE checklists ADD COLUMN source_kind TEXT NOT NULL DEFAULT 'legacy' CHECK(source_kind IN ('standard','user','project','legacy'));
ALTER TABLE checklists ADD COLUMN source_version INTEGER CHECK(source_version IS NULL OR source_version >= 1);
ALTER TABLE checklists ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json));
UPDATE checklists
SET source_kind='standard', source_version=(SELECT version FROM template_items t WHERE t.template_key=checklists.template_key)
WHERE EXISTS (SELECT 1 FROM template_items t WHERE t.template_key=checklists.template_key);
CREATE INDEX checklist_source ON checklists(project_id,template_key);
