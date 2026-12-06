import { readJsonBody, requireRole, supabaseRest } from '../_supabase.js';

export default async function handler(req, res) {
  const staff = await requireRole(req, res, ['staff', 'admin']);
  if (!staff) return;

  if (req.method === 'GET') {
    try {
      const scales = await supabaseRest('scales?order=created_at.desc', { useServiceRole: true });
      return res.status(200).json({ scales });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const { id, version = 'scale-v1', title, citation, description, min_score = 0, max_score = 3, items, is_active = true } = body;

      if (!id || !title || !citation || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: '척도 ID, 제목, 출처, 문항 목록이 필요합니다.' });
      }

      const inserted = await supabaseRest('scales', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: {
          id: String(id).trim(),
          version: String(version).trim(),
          title: String(title).trim(),
          citation: String(citation).trim(),
          description: String(description || '').trim(),
          min_score: Number(min_score),
          max_score: Number(max_score),
          items,
          is_active: Boolean(is_active)
        },
        useServiceRole: true
      });

      return res.status(201).json({ scale: inserted[0] });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
