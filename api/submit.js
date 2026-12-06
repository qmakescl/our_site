import { SAMPLE_SCALE } from '../lib/sample-scale.js';
import {
  CRISIS_GUIDANCE,
  NON_DIAGNOSIS_NOTICE,
  calculateScore,
  checkCrisisTrigger,
  validateAnswers
} from '../lib/scoring.js';
import { getAuthenticatedUser, getSupabaseConfig, readJsonBody, supabaseRest } from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const { scale_id, scale_version = 'scale-v1', answers } = body;

    if (!scale_id) {
      return res.status(400).json({ error: 'scale_id가 필요합니다.' });
    }

    const { configured } = getSupabaseConfig();
    let scaleDef = SAMPLE_SCALE;

    if (configured) {
      const rows = await supabaseRest(
        `scales?id=eq.${encodeURIComponent(scale_id)}&version=eq.${encodeURIComponent(scale_version)}&is_active=eq.true&limit=1`,
        { useServiceRole: true }
      );
      if (!rows || rows.length === 0) {
        return res.status(404).json({ error: '활성화된 척도를 찾을 수 없습니다.' });
      }
      scaleDef = rows[0];
    } else if (scale_id !== SAMPLE_SCALE.id) {
      return res.status(404).json({ error: '데모 모드에서는 샘플 척도만 지원됩니다.' });
    }

    const check = validateAnswers(answers, scaleDef);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const { totalScore } = calculateScore(answers, scaleDef);
    const crisisTriggered = checkCrisisTrigger(answers, scaleDef);

    const user = configured ? await getAuthenticatedUser(req) : null;

    // 방문자(비로그인)는 DB에 저장하지 않음 (US-001)
    if (!user) {
      return res.status(200).json({
        saved: false,
        scale_id: scaleDef.id,
        scale_version: scaleDef.version,
        scale_title: scaleDef.title,
        total_score: totalScore,
        crisis_triggered: crisisTriggered,
        non_diagnosis_notice: NON_DIAGNOSIS_NOTICE,
        crisis_guidance: crisisTriggered ? CRISIS_GUIDANCE : null
      });
    }

    // 일반사용자(로그인): 동의 기록 확인 후 시점(time_point) 계산 및 저장 (US-003)
    const consents = await supabaseRest(
      `consents?user_id=eq.${encodeURIComponent(user.id)}&agreed=eq.true&limit=1`,
      { useServiceRole: true }
    );
    if (!consents || consents.length === 0) {
      return res.status(403).json({ error: '개인정보 수집·이용 동의가 먼저 필요합니다.' });
    }

    const prev = await supabaseRest(
      `responses?user_id=eq.${encodeURIComponent(user.id)}&scale_id=eq.${encodeURIComponent(scaleDef.id)}&select=time_point&order=time_point.desc&limit=1`,
      { useServiceRole: true }
    );
    const nextTimePoint = prev && prev.length > 0 ? prev[0].time_point + 1 : 1;

    const inserted = await supabaseRest('responses', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        user_id: user.id,
        scale_id: scaleDef.id,
        scale_version: scaleDef.version,
        time_point: nextTimePoint,
        answers,
        total_score: totalScore,
        crisis_triggered: crisisTriggered
      },
      useServiceRole: true
    });

    return res.status(201).json({
      saved: true,
      response: inserted[0],
      scale_title: scaleDef.title,
      total_score: totalScore,
      crisis_triggered: crisisTriggered,
      non_diagnosis_notice: NON_DIAGNOSIS_NOTICE,
      crisis_guidance: crisisTriggered ? CRISIS_GUIDANCE : null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
