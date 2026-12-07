import type { Bod, BodBinding } from './model.ts';

export type BodDefinition = {
  definition_key: string;
  version: number;
  source_kind?: 'standard' | 'user' | 'organization';
  title: string;
  discipline: string;
  stage: string;
  value_kind: 'number' | 'text' | 'choice';
  unit: string;
  alternatives: readonly string[];
  applicability: string;
  evidence: string;
  approval: string;
};

export type LocalBodDefinitionInput = Omit<
  BodDefinition,
  'definition_key' | 'version' | 'source_kind'
> & {
  source_kind: 'user' | 'organization';
  definition_key?: string;
  expected_version?: number;
};

// Generic subjects only. No selected project values or technical defaults.
export const standardBodDefinitions: readonly BodDefinition[] = [
  {
    definition_key: 'BOD-DC-001',
    version: 1,
    title: '전력 수전 조건',
    discipline: '전기',
    stage: '기본계획',
    value_kind: 'text',
    unit: '',
    alternatives: [],
    applicability: '전력 공급 조건을 확정하는 프로젝트',
    evidence: '공급 협의 및 수전계통 자료',
    approval: '발주자 및 전기 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-002',
    version: 1,
    title: '전산실 환경 설계 조건',
    discipline: '기계',
    stage: '기본설계',
    value_kind: 'text',
    unit: '',
    alternatives: [],
    applicability: '전산 장비 환경 조건 검토 대상',
    evidence: '장비 요구 조건과 공조 설계 근거',
    approval: '운영자 및 기계 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-003',
    version: 1,
    title: '전산실 설계 바닥하중',
    discipline: '구조',
    stage: '기본설계',
    value_kind: 'number',
    unit: 'kN/m²',
    alternatives: [],
    applicability: '전산 장비가 배치되는 구조 바닥',
    evidence: '장비 하중 자료 및 구조 검토서',
    approval: '구조 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-004',
    version: 1,
    title: '장비 반입 및 교체 전략',
    discipline: '건축',
    stage: '기본계획',
    value_kind: 'text',
    unit: '',
    alternatives: [],
    applicability: '장비 반입 및 유지보수 경로가 필요한 시설',
    evidence: '장비 제원, 반입 동선 및 교체 검토',
    approval: '발주자, 건축 및 관련 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-005',
    version: 1,
    title: '통신 인입 경로 구성',
    discipline: '통신',
    stage: '기본계획',
    value_kind: 'text',
    unit: '',
    alternatives: [],
    applicability: '외부 통신 연결이 필요한 시설',
    evidence: '사업자 협의, 인입 경로 및 장애 검토',
    approval: '운영자 및 통신 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-006',
    version: 1,
    title: '전산실 화재 감지 전략',
    discipline: '소방',
    stage: '기본설계',
    value_kind: 'text',
    unit: '',
    alternatives: [],
    applicability: '전산실 화재 감지 설계 대상',
    evidence: '위험 검토 및 관련 기준과 설비 계통',
    approval: '소방 설계 책임자 및 필요 승인 주체',
  },
  {
    definition_key: 'BOD-DC-007',
    version: 1,
    title: 'IT Load',
    discipline: '전기',
    stage: '기본계획',
    value_kind: 'number',
    unit: 'MW',
    alternatives: [],
    applicability: 'IT 장비 전력 규모 검토 대상',
    evidence: 'IT 장비 계획 및 전력 수지',
    approval: '발주자 및 전기 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-008',
    version: 1,
    title: 'PUE 목표',
    discipline: '기계',
    stage: '기본계획',
    value_kind: 'number',
    unit: '',
    alternatives: [],
    applicability: '시설 에너지 효율 목표를 관리하는 프로젝트',
    evidence: '전력 수지, 냉각 계획 및 산정 조건',
    approval: '발주자 및 관련 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-009',
    version: 1,
    title: '랙 밀도',
    discipline: '전기',
    stage: '기본계획',
    value_kind: 'number',
    unit: 'kW/rack',
    alternatives: [],
    applicability: '랙 단위 설계 부하 검토 대상',
    evidence: '랙 구성 및 IT 장비 요구 조건',
    approval: '발주자 및 전기·기계 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-010',
    version: 1,
    title: '이중화 기준',
    discipline: '전기',
    stage: '기본계획',
    value_kind: 'text',
    unit: '',
    alternatives: [],
    applicability: '시설 가용성 및 이중화 요구 검토 대상',
    evidence: '가용성 요구 조건, 계통 및 장애 시나리오',
    approval: '발주자 및 관련 설계 책임자',
  },
  {
    definition_key: 'BOD-DC-011',
    version: 1,
    title: '냉각 방식',
    discipline: '기계',
    stage: '기본계획',
    value_kind: 'text',
    unit: '',
    alternatives: ['공랭', '직접액체냉각', '침지냉각', '복합 방식'],
    applicability: 'IT 장비 열 제거 전략 검토 대상',
    evidence: 'IT 장비 요구 조건, 열 수지 및 냉각계통',
    approval: '발주자 및 기계 설계 책임자',
  },
];

export type BodSelection = { definition_key: string; version: number; bod_id?: string };

export function bodValueIssues(definition: BodDefinition, value: string, unit: string): string[] {
  const issues: string[] = [];
  if (definition.unit && unit !== definition.unit) issues.push('정의 단위 불일치');
  const trimmed = value.trim();
  if (
    trimmed &&
    definition.value_kind === 'number' &&
    (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed) ||
      !Number.isFinite(Number(trimmed)))
  )
    issues.push('유한한 숫자 입력 필요');
  if (trimmed && definition.value_kind === 'choice' && !definition.alternatives.includes(trimmed))
    issues.push('정의 선택지 불일치');
  return issues;
}

export function parseBodSelections(raw: unknown): BodSelection[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 1000)
    throw Error('BoD selection required');
  const seen = new Set<string>();
  const targets = new Set<string>();
  return raw.map((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item))
      throw Error('Invalid BoD selection');
    const { definition_key, version, bod_id } = item as Record<string, unknown>;
    if (
      typeof definition_key !== 'string' ||
      !definition_key.trim() ||
      definition_key.length > 300 ||
      typeof version !== 'number' ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      seen.has(definition_key)
    )
      throw Error('Invalid or duplicate BoD definition version');
    seen.add(definition_key);
    if (bod_id !== undefined) {
      if (
        typeof bod_id !== 'string' ||
        !bod_id.trim() ||
        bod_id.length > 300 ||
        targets.has(bod_id)
      )
        throw Error('Invalid or duplicate BoD instance target');
      targets.add(bod_id);
      return { definition_key, version, bod_id };
    }
    return { definition_key, version };
  });
}

export function previewBodDefinitions(
  selections: readonly BodSelection[],
  definitions: readonly BodDefinition[],
  instances: readonly Bod[],
  bindings: readonly BodBinding[],
) {
  return selections.map(({ definition_key, version, bod_id }) => {
    const definition = definitions.find(
      (item) => item.definition_key === definition_key && item.version === version,
    );
    if (!definition) throw Error('Unknown BoD definition version');
    const binding = bindings.find((item) => item.definition_key === definition_key);
    const legacyMatches = instances
      .filter((item) => item.title === definition.title)
      .map((item) => item.id);
    const target = instances.find((item) => item.id === (binding?.bod_id ?? bod_id));
    const issues: string[] = [];
    let status: 'add' | 'bind' | 'existing' | 'title_conflict' | 'binding_conflict' = 'add';
    if (binding) status = 'existing';
    else if (bod_id !== undefined) {
      if (!target || bindings.some((item) => item.bod_id === bod_id))
        issues.push('연결 대상 없음 또는 이미 연결됨');
      if (target) issues.push(...bodValueIssues(definition, target.value, target.unit));
      if (legacyMatches.some((id) => id !== bod_id)) issues.push('동일 제목의 다른 항목 존재');
      status = issues.length ? 'binding_conflict' : 'bind';
    } else if (legacyMatches.length) status = 'title_conflict';
    return {
      definition,
      status,
      existing: binding ?? null,
      legacyMatches,
      target: target ?? null,
      issues,
    };
  });
}

export type BodDefinitionPreview = {
  project: string;
  revision: number;
  token: string;
  rows: ReturnType<typeof previewBodDefinitions>;
};
