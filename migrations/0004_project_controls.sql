CREATE TABLE project_data_dates (
  project_id TEXT NOT NULL PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  data_date INTEGER NOT NULL CHECK(data_date BETWEEN -719162 AND 2932896)
);
CREATE TABLE activity_progress (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL PRIMARY KEY,
  actual_start INTEGER CHECK(actual_start BETWEEN -719162 AND 2932896),
  actual_finish INTEGER CHECK(actual_finish BETWEEN -719162 AND 2932896),
  original_duration INTEGER NOT NULL CHECK(original_duration >= 0),
  remaining_duration INTEGER NOT NULL CHECK(remaining_duration >= 0),
  progress INTEGER NOT NULL CHECK(progress BETWEEN 0 AND 100),
  activity_status TEXT NOT NULL CHECK(activity_status IN ('not_started','in_progress','complete')),
  FOREIGN KEY(project_id,activity_id) REFERENCES activities(project_id,id) ON DELETE CASCADE,
  CHECK(
    (activity_status='not_started' AND actual_start IS NULL AND actual_finish IS NULL AND progress=0)
    OR (activity_status='in_progress' AND actual_start IS NOT NULL AND actual_finish IS NULL AND progress<100 AND remaining_duration>0)
    OR (activity_status='complete' AND actual_start IS NOT NULL AND actual_finish IS NOT NULL AND actual_finish>=actual_start AND progress=100 AND remaining_duration=0)
  )
);
CREATE TABLE schedule_baselines (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 300),
  created_at TEXT NOT NULL,
  source_revision INTEGER NOT NULL CHECK(source_revision >= 0),
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  UNIQUE(project_id,id)
);
CREATE TABLE active_baselines (
  project_id TEXT NOT NULL PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  baseline_id TEXT NOT NULL,
  FOREIGN KEY(project_id,baseline_id) REFERENCES schedule_baselines(project_id,id) ON DELETE CASCADE
);
CREATE TRIGGER schedule_baselines_immutable BEFORE UPDATE ON schedule_baselines
BEGIN
  SELECT RAISE(ABORT,'Baseline is immutable');
END;
