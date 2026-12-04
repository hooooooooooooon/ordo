import type { Checklist } from '../../core/model.ts';
export function sourceLabel(item: Pick<Checklist, 'source_kind' | 'source_version'>): string {
  const source = { standard: '표준', user: '사용자', project: '프로젝트', legacy: '기존' }[
    item.source_kind
  ];
  return source + (item.source_version === null ? '' : ' v' + item.source_version);
}
export function guidanceOf(metadata: string): string {
  const value: unknown = JSON.parse(metadata);
  return value &&
    typeof value === 'object' &&
    'guidance' in value &&
    typeof value.guidance === 'string'
    ? value.guidance
    : '';
}
