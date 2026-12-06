import { computeDescriptiveStats } from '../../lib/export.js';
import { requireRole, supabaseRest } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const staff = await requireRole(req, res, ['staff', 'admin']);
  if (!staff) return;

  try {
    const responses = await supabaseRest(
      'responses?select=scale_id,scale_version,total_score,crisis_triggered,created_at',
      { useServiceRole: true }
    );

    const byScale = {};
    for (const r of responses) {
      const key = `${r.scale_id} (${r.scale_version})`;
      if (!byScale[key]) byScale[key] = [];
      byScale[key].push(r.total_score);
    }

    const statsByScale = Object.entries(byScale).map(([scale, scores]) => ({
      scale,
      ...computeDescriptiveStats(scores)
    }));

    return res.status(200).json({
      total_responses: responses.length,
      crisis_count: responses.filter((r) => r.crisis_triggered).length,
      stats_by_scale: statsByScale
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
