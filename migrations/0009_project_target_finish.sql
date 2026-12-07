CREATE TABLE project_target_finishes (
  project_id TEXT NOT NULL PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  target_finish_day INTEGER NOT NULL CHECK(target_finish_day BETWEEN -719162 AND 2932896)
);
