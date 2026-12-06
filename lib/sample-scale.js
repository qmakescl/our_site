/**
 * PRD v0.1 4절 손계산 예시 기준 기본 샘플 척도.
 * 실제 척도 확정 후 관리자 화면(F1-2b)에서 등록·교체합니다.
 */
export const SAMPLE_SCALE = {
  id: 'sample-check',
  version: 'scale-v1',
  title: '자기점검 샘플 척도 (예시)',
  citation: '출처: 미정(확인 필요) — PRD v0.1 4절 손계산 예시용 기본 템플릿',
  description:
    '최근 2주간의 상태를 0(전혀 아님)~3(거의 매일)으로 응답하는 자기이해용 샘플 척도입니다. 본 결과는 의학적 진단이 아닙니다.',
  min_score: 0,
  max_score: 3,
  options: [
    { value: 0, label: '전혀 아님 (0)' },
    { value: 1, label: '며칠 동안 (1)' },
    { value: 2, label: '일주일 이상 (2)' },
    { value: 3, label: '거의 매일 (3)' }
  ],
  items: [
    { index: 1, text: '일상 활동에 대한 흥미나 즐거움이 줄어들었다.', reverse: false, is_crisis_item: false },
    { index: 2, text: '기분이 가라앉거나 우울하거나 희망이 없다고 느꼈다.', reverse: false, is_crisis_item: false },
    { index: 3, text: '잠들기 어렵거나 자주 깨거나 너무 많이 잤다.', reverse: false, is_crisis_item: false },
    { index: 4, text: '피곤하거나 기운이 없다고 느꼈다.', reverse: false, is_crisis_item: false },
    { index: 5, text: '식욕이 줄었거나 과식을 했다.', reverse: false, is_crisis_item: false },
    { index: 6, text: '자신에 대해 부정적으로 느꼈다.', reverse: false, is_crisis_item: false },
    { index: 7, text: '집중하기가 어려웠다.', reverse: false, is_crisis_item: false },
    { index: 8, text: '움직임이나 말이 평소보다 느리거나 초조했다.', reverse: false, is_crisis_item: false },
    { index: 9, text: '자신을 해치거나 죽는 것이 낫겠다는 생각을 했다.', reverse: false, is_crisis_item: true }
  ]
};
