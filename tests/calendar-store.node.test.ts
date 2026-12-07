import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../app/server/store.ts';
import { analyzeProjectCpm } from '../app/core/project-cpm.ts';
import type { Snapshot } from '../app/core/model.ts';

test('calendar storage, revision, project isolation, duplication and file reopen preserve dates', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-calendar-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    let p = store.command({ op: 'create', name: 'Calendar', demo: true }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Other', demo: true }) as Snapshot;
    const original = structuredClone(p.activities);
    const update = (op: string, fields: object) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    p = update('calendar_save', {
      patch: {
        name: 'Weekdays',
        week_mask: 31,
        exceptions: [{ day: p.activities[1]!.start_day, working: true }],
      },
    });
    const cal = p.calendars[0]!;
    p = update('calendar_default', { calendar_id: cal.id });
    p = update('activity_calendar', {
      patch: { activity_id: p.activities[1]!.id, calendar_id: cal.id },
    });
    assert.deepEqual(
      p.activities.map((a) => ({ ...a })),
      original,
    );
    assert.ok(analyzeProjectCpm(p).rows.length);
    assert.throws(() => update('calendar_save', { patch: { id: cal.id, deleted: true } }));
    assert.throws(() =>
      store.command({
        op: 'calendar_default',
        project: other.project.id,
        revision: other.project.revision,
        calendar_id: cal.id,
      }),
    );
    const copy = store.command({
      op: 'duplicate',
      project: p.project.id,
      name: 'Copy',
    }) as Snapshot;
    assert.notEqual(copy.defaultCalendarId, cal.id);
    assert.equal(copy.defaultCalendarId, copy.calendars[0]?.id);
    assert.equal(copy.activityCalendars[0]?.calendar_id, copy.defaultCalendarId);
    assert.equal(copy.calendarExceptions[0]?.day, p.calendarExceptions[0]?.day);
    store.command({ op: 'delete', project: copy.project.id, revision: copy.project.revision });
    store.db.close();
    store = openStore(path);
    const restored = store.snapshot(p.project.id);
    assert.equal(restored.defaultCalendarId, cal.id);
    assert.deepEqual(
      restored.activities.map((a) => ({ ...a })),
      original,
    );
    assert.deepEqual(restored.calendarExceptions, p.calendarExceptions);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
