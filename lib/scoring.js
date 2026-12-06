/**
 * 비진단 고지 및 위기 문항(1점 이상) 도달 시 안내 문구.
 */
export const NON_DIAGNOSIS_NOTICE =
  '본 결과는 의학적 진단이 아니며, 자기이해를 돕기 위한 참고 정보입니다.';

export const CRISIS_GUIDANCE = {
  title: '도움이 필요하시면 지금 바로 전문가와 이야기해 보세요',
  message:
    '힘든 마음이 들거나 자신을 해치고 싶은 생각이 든다면 혼자 감당하지 마세요. 본 서비스는 의학적 진단이나 실시간 위기 개입을 제공하지 않으므로 아래 전문 기관으로 즉시 연락하시기 바랍니다.',
  contacts: [
    { name: '자살예방 상담전화', number: '109', note: '24시간 무료 상담' },
    { name: '정신건강 상담전화', number: '1577-0199', note: '24시간 상담' },
    { name: '가까운 정신건강복지센터·학생상담센터', number: '지역/교내 상담센터 방문 또는 전화', note: '전문 상담 연계' }
  ]
};

/**
 * 응답 배열이 척도 정의(문항 수, 정수 여부, min~max 범위)를 만족하는지 검증한다.
 */
export function validateAnswers(answers, scaleDef) {
  if (!scaleDef || !Array.isArray(scaleDef.items)) {
    return { valid: false, error: '유효하지 않은 척도 정의입니다.' };
  }
  const expectedCount = scaleDef.items.length;
  if (!Array.isArray(answers) || answers.length !== expectedCount) {
    return {
      valid: false,
      error: `모든 문항(${expectedCount}개)에 응답해 주세요.`
    };
  }

  const min = Number(scaleDef.min_score ?? 0);
  const max = Number(scaleDef.max_score ?? 3);

  for (let i = 0; i < expectedCount; i++) {
    const val = answers[i];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < min || val > max) {
      return {
        valid: false,
        error: `${i + 1}번 문항 응답(${val})이 허용 범위(${min}~${max})를 벗어났습니다.`
      };
    }
  }

  return { valid: true };
}

/**
 * 역문항을 처리한 뒤 단순 합계 점수를 계산한다.
 * 구간/절단점 해석 없이 합계 점수만 반환한다(PRD v0.1 4절).
 */
export function calculateScore(answers, scaleDef) {
  const check = validateAnswers(answers, scaleDef);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const min = Number(scaleDef.min_score ?? 0);
  const max = Number(scaleDef.max_score ?? 3);

  let totalScore = 0;
  const processedAnswers = scaleDef.items.map((item, idx) => {
    const raw = answers[idx];
    const scored = item.reverse ? max + min - raw : raw;
    totalScore += scored;
    return scored;
  });

  return {
    totalScore,
    processedAnswers
  };
}

/**
 * 위기 문항(is_crisis_item === true) 응답이 1점 이상인지 확인한다.
 * (사용자 확정: 총점 컷오프 없이 문항 기준만 적용)
 */
export function checkCrisisTrigger(answers, scaleDef) {
  if (!scaleDef || !Array.isArray(scaleDef.items) || !Array.isArray(answers)) {
    return false;
  }
  return scaleDef.items.some((item, idx) => Boolean(item.is_crisis_item) && Number(answers[idx]) >= 1);
}
