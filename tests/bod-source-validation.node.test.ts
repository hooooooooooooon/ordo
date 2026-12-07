import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBodSource } from '../app/core/bod-source-validation.ts';

function fixture() {
  const sha256 = 'a'.repeat(64);
  const register = {
    source_id: 'BOD-' + sha256.slice(0, 12),
    sha256,
    classification: 'LOCAL_ONLY',
    sheets: [
      {
        name: 'fixture',
        meaningful_rows: [4, 5],
        merges: ['A4:A5'],
        cells: [
          { ref: 'A4', value: 'category' },
          { ref: 'C4', value: 'topic A' },
          { ref: 'C5', value: 'topic B' },
          { ref: 'E4', value: 'private choice' },
        ],
      },
    ],
  };
  const items = [4, 5].map((row) => ({
    source_item_id: register.source_id + '-S1-R00' + row,
    sheet: 'fixture',
    row,
    source_cells: {
      A: 'A4',
      B: 'B' + row,
      C: 'C' + row,
      D: 'D' + row,
      E: 'E' + row,
      F: 'F' + row,
    },
    raw: {
      A: row === 4 ? 'category' : null,
      B: null,
      C: row === 4 ? 'topic A' : 'topic B',
      D: null,
      E: row === 4 ? 'private choice' : null,
      F: null,
    },
    topic: row === 4 ? 'topic A' : 'topic B',
    classification: 'category',
    section: null,
    review_content: null,
    record_type: 'bod_review',
    privacy: 'LOCAL_ONLY',
    status: 'EXTRACTED',
    selected_project_value: row === 4 ? 'private choice' : null,
    selection_rationale: null,
    duration: null,
    predecessors: null,
    implementation_mapping: {
      status: 'PENDING',
      candidate_library_ids: ['DCB1-E05'],
      candidate_library_version: 1,
    },
  }));
  return { register, items, library: [{ template_key: 'DCB1-E05', version: 1 }] };
}

test('local source preflight preserves row coverage, merge anchors and candidate versions', () => {
  const { register, items, library } = fixture();
  const summary = validateBodSource(register, items, library);
  assert.deepEqual(summary, {
    sheets: 1,
    records: 2,
    reviews: 2,
    notes: 0,
    candidateDefinitions: 1,
  });
  assert.ok(!JSON.stringify(summary).includes('private choice'));
  assert.throws(() => validateBodSource(register, items.slice(0, 1), library));
  assert.throws(() => validateBodSource(register, [items[0], items[0]], library));
  assert.throws(() => validateBodSource(register, items, []));
  assert.throws(() =>
    validateBodSource(register, items, [{ template_key: 'DCB1-E05', version: 2 }]),
  );
  const altered = structuredClone(items);
  altered[1]!.source_cells.A = 'A5';
  assert.throws(() => validateBodSource(register, altered, library));
  const changed = structuredClone(items);
  changed[0]!.selected_project_value = 'different choice';
  assert.throws(() => validateBodSource(register, changed, library));
  const raw = structuredClone(items);
  raw[0]!.raw.E = 'different choice';
  assert.throws(() => validateBodSource(register, raw, library));
});
