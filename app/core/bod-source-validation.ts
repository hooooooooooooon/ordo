import { z } from 'zod';

const sourceId = z.string().regex(/^BOD-[a-f0-9]{12}$/);
const cellRef = z.string().regex(/^[A-F][1-9][0-9]*$/);
const fields = <T extends z.ZodType>(schema: T) =>
  z.object({ A: schema, B: schema, C: schema, D: schema, E: schema, F: schema });
const nullableText = z.string().nullable();
const registerSchema = z.object({
  source_id: sourceId,
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  classification: z.literal('LOCAL_ONLY'),
  sheets: z
    .array(
      z.object({
        name: z.string().min(1),
        meaningful_rows: z.array(z.number().int().min(4)),
        cells: z.array(z.object({ ref: cellRef, value: nullableText })),
        merges: z.array(z.string().regex(/^[A-F][1-9][0-9]*:[A-F][1-9][0-9]*$/)),
      }),
    )
    .min(1),
});
const itemSchema = z.object({
  source_item_id: z.string().min(1),
  sheet: z.string().min(1),
  row: z.number().int().min(4),
  source_cells: fields(cellRef),
  raw: fields(nullableText),
  topic: z.string().min(1),
  classification: nullableText,
  section: nullableText,
  review_content: nullableText,
  record_type: z.enum(['bod_review', 'note']),
  privacy: z.literal('LOCAL_ONLY'),
  status: z.literal('EXTRACTED'),
  selected_project_value: nullableText,
  selection_rationale: nullableText,
  duration: z.null(),
  predecessors: z.null(),
  implementation_mapping: z.object({
    status: z.literal('PENDING'),
    candidate_library_ids: z.array(z.string().min(1)).min(1),
    candidate_library_version: z.number().int().positive(),
  }),
});
type CandidateDefinition = { template_key: string; version: number };
const columns = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

function anchorFor(ref: string, merges: readonly string[]) {
  const column = ref.charCodeAt(0);
  const row = Number(ref.slice(1));
  for (const merge of merges) {
    const [a, b] = merge.split(':') as [string, string];
    if (
      column >= a.charCodeAt(0) &&
      column <= b.charCodeAt(0) &&
      row >= Number(a.slice(1)) &&
      row <= Number(b.slice(1))
    )
      return a;
  }
  return ref;
}

// Read-only preflight. Never return private source strings or write project records.
export function validateBodSource(
  rawRegister: unknown,
  rawItems: unknown,
  library: readonly CandidateDefinition[],
) {
  const registerResult = registerSchema.safeParse(rawRegister);
  const itemsResult = z.array(itemSchema).safeParse(rawItems);
  if (!registerResult.success || !itemsResult.success) throw Error('Invalid local BoD source schema');
  const register = registerResult.data;
  const items = itemsResult.data;
  if (register.source_id !== 'BOD-' + register.sha256.slice(0, 12))
    throw Error('Source ID does not match recorded digest');
  const sheets = new Map(
    register.sheets.map((sheet, i) => [
      sheet.name,
      {
        number: i + 1,
        rows: new Set(sheet.meaningful_rows),
        merges: sheet.merges,
        cells: new Map(sheet.cells.map((cell) => [cell.ref, cell.value])),
      },
    ]),
  );
  if (sheets.size !== register.sheets.length) throw Error('Duplicate source sheet');
  if (
    register.sheets.some(
      (sheet) =>
        new Set(sheet.meaningful_rows).size !== sheet.meaningful_rows.length ||
        new Set(sheet.cells.map((cell) => cell.ref)).size !== sheet.cells.length,
    )
  )
    throw Error('Duplicate source row or cell');
  const expected = register.sheets.reduce((sum, sheet) => sum + sheet.meaningful_rows.length, 0);
  const seen = new Set<string>();
  const definitions = new Set(library.map((d) => d.template_key + ':' + d.version));
  const candidates = new Set<string>();
  let reviews = 0;
  let notes = 0;
  for (const item of items) {
    const sheet = sheets.get(item.sheet);
    if (!sheet || !sheet.rows.has(item.row)) throw Error('Unknown source row');
    const id =
      register.source_id + '-S' + sheet.number + '-R' + String(item.row).padStart(3, '0');
    if (seen.has(id) || id !== item.source_item_id) throw Error('Invalid or duplicate source item');
    seen.add(id);
    for (const column of columns) {
      if ((sheet.cells.get(column + item.row) ?? null) !== item.raw[column])
        throw Error('Raw source cell mismatch');
      if (item.source_cells[column] !== anchorFor(column + item.row, sheet.merges))
        throw Error('Invalid merged source anchor');
    }
    if (item.record_type === 'bod_review') {
      reviews++;
      const source = (column: (typeof columns)[number]) =>
        sheet.cells.get(item.source_cells[column]) ?? null;
      if (
        source('A') !== item.classification ||
        source('B') !== item.section ||
        source('C') !== item.topic ||
        source('D') !== item.review_content ||
        source('E') !== item.selected_project_value ||
        source('F') !== item.selection_rationale
      )
        throw Error('Normalized source field mismatch');
    } else {
      notes++;
      if (item.selected_project_value !== null || item.selection_rationale !== null)
        throw Error('Source note cannot become a selected design value');
    }
    const mapping = item.implementation_mapping;
    if (new Set(mapping.candidate_library_ids).size !== mapping.candidate_library_ids.length)
      throw Error('Duplicate candidate definition');
    for (const key of mapping.candidate_library_ids) {
      const identity = key + ':' + mapping.candidate_library_version;
      if (!definitions.has(identity)) throw Error('Candidate definition or version is missing');
      candidates.add(identity);
    }
  }
  if (seen.size !== expected) throw Error('Incomplete source coverage');
  return {
    sheets: sheets.size,
    records: seen.size,
    reviews,
    notes,
    candidateDefinitions: candidates.size,
  };
}
