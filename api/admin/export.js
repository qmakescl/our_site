import { buildAnonymizedCsv } from '../../lib/export.js';
import { requireRole, supabaseRest } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const staff = await requireRole(req, res, ['staff', 'admin']);
  if (!staff) return;

  try {
    const responses = await supabaseRest(
      'responses?order=created_at.asc&select=user_id,time_point,scale_id,scale_version,answers,total_score,crisis_triggered,created_at',
      { useServiceRole: true }
    );
    const users = await supabaseRest('users?select=id,age_or_group', { useServiceRole: true });
    const ageMap = new Map(users.map((u) => [u.id, u.age_or_group]));

    const enriched = responses.map((r) => ({
      ...r,
      age_or_group: ageMap.get(r.user_id) || ''
    }));

    const csv = buildAnonymizedCsv(enriched);
    const filename = `responses_anonymized_${new Date().toISOString().slice(0, 10)}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
