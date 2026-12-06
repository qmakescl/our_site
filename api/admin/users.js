import { anonymizeUserId } from '../../lib/export.js';
import { readJsonBody, requireRole, supabaseRest } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const staff = await requireRole(req, res, ['staff', 'admin']);
    if (!staff) return;

    try {
      const users = await supabaseRest(
        'users?order=created_at.desc&select=id,role,age_or_group,created_at',
        { useServiceRole: true }
      );
      const safeUsers = users.map((u) => ({
        id: u.id,
        anon_id: anonymizeUserId(u.id),
        role: u.role,
        age_or_group: u.age_or_group,
        created_at: u.created_at
      }));
      return res.status(200).json({ users: safeUsers });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // 관리자·스태프 권한 부여는 최고 관리자(admin)만 가능 (F2-N2)
  if (req.method === 'PATCH') {
    const admin = await requireRole(req, res, ['admin']);
    if (!admin) return;

    try {
      const body = await readJsonBody(req);
      const { user_id, role } = body;
      if (!user_id || !['user', 'staff', 'admin'].includes(role)) {
        return res.status(400).json({ error: '유효한 user_id와 role(user|staff|admin)이 필요합니다.' });
      }

      const updated = await supabaseRest(`users?id=eq.${encodeURIComponent(user_id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: { role },
        useServiceRole: true
      });
      return res.status(200).json({ user: updated[0] });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
