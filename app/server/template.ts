import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { groups } from '../core/model.ts';
import type { LibraryDefinition } from '../core/model.ts';

const allowedMetadata = ['kind', 'stage', 'guidance', 'tags', 'profiles'];
function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('정의 객체 필요');
    return value as Record<string, unknown>;
}
function field(value: unknown, label: string, max = 300): string {
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw Error('유효하지 않은 ' + label);
    return value.trim();
}
export function definitionFields(raw: unknown) {
    const o = record(raw);
    const group_name = field(o.group_name, '공종');
    if (!groups.includes(group_name as typeof groups[number])) throw Error('공종 오류');
    const meta = record(o.metadata ?? {});
    const ordered: Record<string, string | string[]> = {};
    for (const key of Object.keys(meta).sort()) {
        if (!allowedMetadata.includes(key)) throw Error('지원하지 않는 메타데이터: ' + key);
        const value = meta[key];
        if (key === 'tags' || key === 'profiles') {
            if (!Array.isArray(value) || value.length > 50) throw Error('메타데이터 배열 오류');
            ordered[key] = value.map(v => field(v, key));
        } else ordered[key] = field(value, key, 10000);
    }
    return { group_name, section: field(o.section, '분류'), title: field(o.title, '항목명'), metadata_json: JSON.stringify(ordered) };
}
export function loadStandardLibrary(root = resolve('library/standard')): LibraryDefinition[] {
    const result: LibraryDefinition[] = [], seen = new Set<string>();
    for (const file of readdirSync(root).filter(f => f.endsWith('.json')).sort()) {
        const list: unknown = JSON.parse(readFileSync(resolve(root, file), 'utf8'));
        if (!Array.isArray(list)) throw Error('라이브러리 배열 필요: ' + file);
        for (const raw of list) {
            const o = record(raw), key = field(o.template_key, 'ID');
            if (!/^[A-Z0-9][A-Z0-9_-]{0,119}$/.test(key) || /^(USER|PROJECT)-/.test(key) || seen.has(key)) throw Error('표준 ID 중복 또는 오류: ' + key);
            if (typeof o.version !== 'number' || !Number.isSafeInteger(o.version) || o.version < 1) throw Error('버전 오류: ' + key);
            seen.add(key);
            result.push({ template_key: key, version: o.version, source_kind: 'standard', ...definitionFields(o) });
        }
    }
    if (!result.length) throw Error('표준 라이브러리가 비어 있습니다.');
    return result;
}
