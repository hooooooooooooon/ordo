CREATE TABLE project_calendars (
  id TEXT NOT NULL PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 300),
  week_mask INTEGER NOT NULL CHECK(week_mask BETWEEN 1 AND 127),
  UNIQUE(project_id,id),
  UNIQUE(project_id,name)
);
CREATE TABLE calendar_exceptions (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  calendar_id TEXT NOT NULL,
  day INTEGER NOT NULL CHECK(day BETWEEN -719162 AND 2932896),
  working INTEGER NOT NULL CHECK(working IN (0,1)),
  PRIMARY KEY(project_id,calendar_id,day),
  FOREIGN KEY(project_id,calendar_id) REFERENCES project_calendars(project_id,id) ON DELETE CASCADE
);
CREATE TABLE project_calendar_defaults (
  project_id TEXT NOT NULL PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  calendar_id TEXT NOT NULL,
  FOREIGN KEY(project_id,calendar_id) REFERENCES project_calendars(project_id,id)
);
CREATE TABLE activity_calendars (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL PRIMARY KEY,
  calendar_id TEXT NOT NULL,
  FOREIGN KEY(project_id,activity_id) REFERENCES activities(project_id,id) ON DELETE CASCADE,
  FOREIGN KEY(project_id,calendar_id) REFERENCES project_calendars(project_id,id)
);
-- Existing projects deliberately retain the implicit seven-day calendar.
