import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_DAYS, WEEKDAYS, compileCalendar } from '../app/core/calendar.ts';
import { toDay } from '../app/core/model.ts';
import {
  auditConstraints,
  resolveConstraintBounds,
  signedWorkingFloat,
  validateConstraints,
} from '../app/core/constraints.ts';

test('constraint input preserves dated conditions and separates placement', () => {
  const day = toDay('2026-12-04');
  const inputs = validateConstraints([
    { kind: 'ALAP', day: null },
    { kind: 'SNET', day },
    { kind: 'SNLT', day: day + 3 },
    { kind: 'FNET', day: day + 1 },
    { kind: 'FNLT', day: day + 4 },
    { kind: 'MS', day: day + 1 },
    { kind: 'MF', day: day + 3 },
  ]);
  assert.deepEqual(resolveConstraintBounds(inputs), {
    placement: 'ALAP',
    startMin: { kind: 'MS', day: day + 1 },
    startMax: { kind: 'MS', day: day + 1 },
    finishMin: { kind: 'MF', day: day + 3 },
    finishMax: { kind: 'MF', day: day + 3 },
  });
  assert.equal(resolveConstraintBounds([{ kind: 'ASAP', day: null }]).placement, 'ASAP');
  assert.equal(resolveConstraintBounds([]).placement, 'ASAP');
});

test('invalid dates, kinds and duplicate or conflicting policies are rejected', () => {
  for (const input of [
    [{ kind: 'MS', day: null }],
    [{ kind: 'MF', day: 0.5 }],
    [{ kind: 'SNET', day: 2932897 }],
    [{ kind: 'unknown', day: 0 }],
    [{ kind: 'ASAP', day: 0 }],
    [
      { kind: 'ASAP', day: null },
      { kind: 'ALAP', day: null },
    ],
    [
      { kind: 'MS', day: 1 },
      { kind: 'MS', day: 2 },
    ],
  ]) {
    assert.throws(() => validateConstraints(input));
  }
});

test('inconsistent dated bounds remain visible and signed float is not variance', () => {
  const bounds = resolveConstraintBounds([
    { kind: 'SNET', day: 12 },
    { kind: 'SNLT', day: 10 },
  ]);
  assert.equal(bounds.startMin?.day, 12);
  assert.equal(bounds.startMax?.day, 10);
  const calendar = compileCalendar(WEEKDAYS);
  const friday = toDay('2026-12-04');
  assert.equal(signedWorkingFloat(calendar, friday + 3, friday), -1);
  assert.equal(signedWorkingFloat(calendar, friday, friday + 3), 1);
});

test('mandatory date conflicts distinguish fixed actuals from calendar and bounds', () => {
  const friday = toDay('2026-12-04');
  const endpoints = {
    start: friday,
    finish: friday + 1,
    fixedStart: false,
    fixedFinish: false,
  };
  const calendar = compileCalendar(WEEKDAYS);
  assert.deepEqual(
    auditConstraints([{ kind: 'MF', day: friday + 1 }], endpoints, calendar, false),
    [],
  );
  const violations = auditConstraints(
    [
      { kind: 'MS', day: friday + 1 },
      { kind: 'MF', day: friday + 2 },
      { kind: 'SNLT', day: friday - 1 },
    ],
    endpoints,
    calendar,
    false,
  );
  assert.deepEqual(
    violations.map((v) => v.reason),
    ['calendar', 'calendar', 'boundary'],
  );
  assert.equal(
    auditConstraints(
      [{ kind: 'MS', day: friday + 1 }],
      { ...endpoints, fixedStart: true },
      calendar,
      false,
    )[0]?.reason,
    'actual',
  );
  assert.deepEqual(
    auditConstraints(
      [
        { kind: 'MS', day: friday },
        { kind: 'MF', day: friday + 1 },
      ],
      endpoints,
      compileCalendar(ALL_DAYS),
      false,
    ),
    [],
  );
});
