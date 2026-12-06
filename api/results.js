import { CRISIS_GUIDANCE, NON_DIAGNOSIS_NOTICE } from '../lib/scoring.js';
import { requireAuth, supabaseRest } from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const responses = await supabaseRest(
      `responses?user_id=eq.${encodeURIComponent(user.id)}&order=created_at.asc&select=id,scale_id,scale_version,time_point,total_score,crisis_triggered,created_at`,
      { useServiceRole: true }
    );

    const feedbackList = responses.map((r, idx) => {
      const prev = idx > 0 ? responses[idx - 1] : null;
      let changeNote = '첫 번째 기록입니다.';
      if (prev && prev.scale_id === r.scale_id) {
        const diff = r.total_score - prev.total_score;
        changeNote =
          diff === 0
            ? '이전 회차와 동일한 합계 점수입니다.'
            : diff > 0
              ? `이전 회차 대비 합계 점수가 ${diff}점 높아졌습니다.`
              : `이전 회차 대비 합계 점수가 ${Math.abs(diff)}점 낮아졌습니다.`;
      }
      return {
        response_id: r.id,
        time_point: r.time_point,
        scale_id: r.scale_id,
        total_score: r.total_score,
        crisis_triggered: r.crisis_triggered,
        note: `${changeNote} (${NON_DIAGNOSIS_NOTICE})`,
        created_at: r.created_at
      };
    });

    const hasCrisis = responses.some((r) => r.crisis_triggered);

    return res.status(200).json({
      responses,
      feedback_list: feedbackList,
      non_diagnosis_notice: NON_DIAGNOSIS_NOTICE,
      crisis_guidance: hasCrisis ? CRISIS_GUIDANCE : null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
