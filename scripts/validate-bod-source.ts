import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateBodSource } from '../app/core/bod-source-validation.ts';
import { loadStandardLibrary } from '../app/server/template.ts';

try {
  const directory = process.argv[2];
  if (!directory) throw Error('Missing local source package directory');
  const read = (name: string): unknown =>
    JSON.parse(readFileSync(resolve(directory, name), 'utf8'));
  const result = validateBodSource(
    read('source-register.json'),
    read('bod-source-items.json'),
    loadStandardLibrary(),
  );
  console.log(JSON.stringify(result));
} catch {
  // No source contents, customer names or local paths in diagnostic output.
  console.error('Local BoD source validation failed. No data was imported.');
  process.exitCode = 1;
}
