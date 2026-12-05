-- WBS activity order is independent of the activity's discipline order.
ALTER TABLE activity_controls ADD COLUMN wbs_sort_order INTEGER NOT NULL DEFAULT 0
  CHECK(typeof(wbs_sort_order)='integer' AND wbs_sort_order>=0);

WITH ranked AS (
  SELECT c.activity_id,
    ROW_NUMBER() OVER (
      PARTITION BY c.project_id,c.wbs_id ORDER BY a.sort_order,a.id
    )-1 AS rank
  FROM activity_controls c JOIN activities a
    ON a.project_id=c.project_id AND a.id=c.activity_id
)
UPDATE activity_controls SET wbs_sort_order=(
  SELECT rank FROM ranked WHERE ranked.activity_id=activity_controls.activity_id
);

CREATE UNIQUE INDEX activity_wbs_order_assigned
ON activity_controls(project_id,wbs_id,wbs_sort_order) WHERE wbs_id IS NOT NULL;
CREATE UNIQUE INDEX activity_wbs_order_unassigned
ON activity_controls(project_id,wbs_sort_order) WHERE wbs_id IS NULL;

DROP TRIGGER activity_controls_default;
CREATE TRIGGER activity_controls_default AFTER INSERT ON activities
BEGIN
  INSERT INTO activity_controls(project_id,activity_id,activity_code,wbs_sort_order)
  VALUES(NEW.project_id,NEW.id,'A-'||NEW.id,
    COALESCE((SELECT MAX(wbs_sort_order) FROM activity_controls
      WHERE project_id=NEW.project_id AND wbs_id IS NULL),-1)+1);
END;
