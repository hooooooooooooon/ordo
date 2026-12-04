export const DAY_MS = 86400000;
export const toDay = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s))
        throw Error('날짜 형식 오류');
    const t = Date.parse(s + 'T00:00:00Z');
    if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s)
        throw Error('유효하지 않은 날짜');
    return t / DAY_MS;
};
export const fromDay = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
export const today = () => { const d = new Date(); return toDay(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); };
export const groups = ['설계 총괄', 'DC 기본계획', '건축', '구조', '토목', '조경', '전기', '통신', '기계', '소방', '인허가', '친환경', '인증', '전문 컨설팅', 'BIM 및 종합조정', '공사비 및 발주', '성과품 납품'];
