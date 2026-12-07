CREATE TABLE activity_constraints (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('ASAP','ALAP','SNET','SNLT','FNET','FNLT','MS','MF')),
  day INTEGER,
  PRIMARY KEY(project_id,activity_id,kind),
  FOREIGN KEY(project_id,activity_id) REFERENCES activities(project_id,id) ON DELETE CASCADE,
  CHECK(
    (kind IN ('ASAP','ALAP') AND day IS NULL)
    OR (kind NOT IN ('ASAP','ALAP') AND day IS NOT NULL AND typeof(day)='integer' AND day BETWEEN -719162 AND 2932896)
  )
);
CREATE UNIQUE INDEX activity_constraints_placement
  ON activity_constraints(project_id,activity_id) WHERE kind IN ('ASAP','ALAP');
