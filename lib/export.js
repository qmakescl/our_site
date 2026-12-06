import crypto from 'node:crypto';

/**
 * 관리자·스태프용 기술통계(N, 평균 M, 표준편차 SD, 점수별 빈도) 계산.
 */
export function computeDescriptiveStats(scores) {
  if (!Array.isArray(scores) || scores.length === 0) {
    return { count: 0, mean: 0, sd: 0, min: null, max: null, frequencies: {} };
  }

  const nums = scores.map(Number).filter((n) => Number.isFinite(n));
  const count = nums.length;
  if (count === 0) {
    return { count: 0, mean: 0, sd: 0, min: null, max: null, frequencies: {} };
  }

  const sum = nums.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  const variance =
    count > 1
      ? nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (count - 1)
      : 0;
  const sd = Math.sqrt(variance);

  const frequencies = {};
  for (const v of nums) {
    frequencies[v] = (frequencies[v] || 0) + 1;
  }

  return {
    count,
    mean: Number(mean.toFixed(2)),
    sd: Number(sd.toFixed(2)),
    min: Math.min(...nums),
    max: Math.max(...nums),
    frequencies
  };
}

/**
 * 개인식별정보(이메일·전화번호·이름)를 제외하고 가명 ID 기반 CSV 문자열(UTF-8 BOM 포함)을 생성한다.
 */
export function anonymizeUserId(userId) {
  return crypto.createHash('sha256').update(String(userId)).digest('hex').slice(0, 12);
}

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAnonymizedCsv(rows) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const maxItems = safeRows.reduce((max, r) => {
    const len = Array.isArray(r.answers) ? r.answers.length : 0;
    return Math.max(max, len);
  }, 0);

  const itemHeaders = Array.from({ length: maxItems }, (_, i) => `q${i + 1}`);
  const headers = [
    'anon_id',
    'time_point',
    'scale_id',
    'scale_version',
    'age_or_group',
    ...itemHeaders,
    'total_score',
    'crisis_triggered',
    'created_at'
  ];

  const lines = [headers.join(',')];

  for (const row of safeRows) {
    const answers = Array.isArray(row.answers) ? row.answers : [];
    const itemCells = Array.from({ length: maxItems }, (_, i) =>
      i < answers.length ? answers[i] : ''
    );
    const cells = [
      anonymizeUserId(row.user_id || row.anon_id || 'unknown'),
      row.time_point ?? '',
      row.scale_id ?? '',
      row.scale_version ?? '',
      row.age_or_group ?? '',
      ...itemCells,
      row.total_score ?? '',
      row.crisis_triggered ? 'true' : 'false',
      row.created_at ?? ''
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return '\uFEFF' + lines.join('\r\n');
}
