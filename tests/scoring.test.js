import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAnonymizedCsv, computeDescriptiveStats } from '../lib/export.js';
import { SAMPLE_SCALE } from '../lib/sample-scale.js';
import { calculateScore, checkCrisisTrigger, validateAnswers } from '../lib/scoring.js';

test('PRD 4절 손계산 예시: [0,1,2,1,0,3,1,2,0] -> 합계 10점', () => {
  const answers = [0, 1, 2, 1, 0, 3, 1, 2, 0];
  const check = validateAnswers(answers, SAMPLE_SCALE);
  assert.equal(check.valid, true);

  const { totalScore } = calculateScore(answers, SAMPLE_SCALE);
  assert.equal(totalScore, 10);
});

test('역문항 처리 규칙 검증 (max + min - raw)', () => {
  const scaleWithReverse = {
    min_score: 1,
    max_score: 5,
    items: [
      { index: 1, text: '정문항', reverse: false, is_crisis_item: false },
      { index: 2, text: '역문항', reverse: true, is_crisis_item: false }
    ]
  };
  const { totalScore, processedAnswers } = calculateScore([4, 2], scaleWithReverse);
  assert.deepEqual(processedAnswers, [4, 4]);
  assert.equal(totalScore, 8);
});

test('허용 범위 밖 또는 문항 수 불일치 응답 거부', () => {
  assert.equal(validateAnswers([0, 1, 2], SAMPLE_SCALE).valid, false);
  assert.equal(validateAnswers([0, 1, 2, 1, 0, 4, 1, 2, 0], SAMPLE_SCALE).valid, false);
  assert.equal(validateAnswers([0, -1, 2, 1, 0, 3, 1, 2, 0], SAMPLE_SCALE).valid, false);
  assert.equal(validateAnswers([0, 1.5, 2, 1, 0, 3, 1, 2, 0], SAMPLE_SCALE).valid, false);
});

test('위기 문항(9번) 1점 이상 시 위기 안내 발동 (문항 기준만 적용)', () => {
  assert.equal(checkCrisisTrigger([3, 3, 3, 3, 3, 3, 3, 3, 0], SAMPLE_SCALE), false);
  assert.equal(checkCrisisTrigger([0, 0, 0, 0, 0, 0, 0, 0, 1], SAMPLE_SCALE), true);
});

test('기술통계(M, SD, 빈도) 및 익명 CSV 내보내기(이메일·전화번호 미포함)', () => {
  const stats = computeDescriptiveStats([10, 12, 14]);
  assert.equal(stats.count, 3);
  assert.equal(stats.mean, 12);
  assert.equal(stats.sd, 2);

  const csv = buildAnonymizedCsv([
    {
      user_id: 'user-uuid-123',
      email: 'secret@example.com',
      phone: '010-1234-5678',
      time_point: 1,
      scale_id: 'sample-check',
      scale_version: 'scale-v1',
      age_or_group: '20대',
      answers: [0, 1, 2, 1, 0, 3, 1, 2, 0],
      total_score: 10,
      crisis_triggered: false,
      created_at: '2026-12-06T00:00:00Z'
    }
  ]);

  assert.equal(csv.includes('secret@example.com'), false);
  assert.equal(csv.includes('010-1234-5678'), false);
  assert.equal(csv.includes('user-uuid-123'), false);
  assert.equal(csv.includes('anon_id,time_point,scale_id'), true);
});
