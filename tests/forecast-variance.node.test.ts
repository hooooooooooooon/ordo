import test from 'node:test';
import assert from 'node:assert/strict';
import type { StatusedRow } from '../app/core/statused-cpm.ts';
import { forecastVariance } from '../app/core/forecast-variance.ts';

test('actual and forecast variances use distinct observed and predicted endpoints', () => {
  const baseline = { id: 'a', start_day: 100, end_day: 120 };
  const row: StatusedRow = {
    id: 'a',
    actualStart: null,
    actualFinish: null,
    calculatedStart: 105,
    calculatedFinish: 123,
    remainingStart: 105,
    remainingFinish: 123,
    remainingDuration: 18,
    durationSource: 'reported',
    totalFloat: 0,
    freeFloat: 0,
    outOfSequence: false,
  };
  assert.deepEqual(forecastVariance(row, baseline), {
    actualStart: null,
    actualFinish: null,
    forecastStart: 5,
    forecastFinish: 3,
  });
  assert.deepEqual(forecastVariance({ ...row, actualStart: 98 }, baseline), {
    actualStart: -2,
    actualFinish: null,
    forecastStart: null,
    forecastFinish: 3,
  });
  assert.deepEqual(forecastVariance({ ...row, actualStart: 98, actualFinish: 119 }, baseline), {
    actualStart: -2,
    actualFinish: -1,
    forecastStart: null,
    forecastFinish: null,
  });
  assert.equal(forecastVariance(row, undefined), null);
});
