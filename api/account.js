import { getSupabaseConfig, readJsonBody, requireAuth, supabaseRest } from './_supabase.js';

export default async function handler(req, res) {
  const user = await requireAuth(req, res);
  if (!user) return;

  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const { agreed, age_or_group } = body;

      if (agreed !== true) {
        return res.status(400).json({ error: '개인정보 수집·이용 동의가 필요합니다.' });
      }
      if (!age_or_group || String(age_or_group).trim().length === 0) {
        return res.status(400).json({ error: '연령대 또는 나이를 입력해 주세요.' });
      }

      // users 프로필 upsert (전화번호·실명 수집 금지)
      await supabaseRest('users', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: {
          id: user.id,
          role: user.role || 'user',
          age_or_group: String(age_or_group).trim().slice(0, 30)
        },
        useServiceRole: true
      });

      await supabaseRest('consents', {
        method: 'POST',
        body: {
          user_id: user.id,
          agreed: true,
          policy_version: 'v0.1'
        },
        useServiceRole: true
      });

      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const cfg = getSupabaseConfig();
      const delRes = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'DELETE',
        headers: {
          apikey: cfg.serviceRoleKey,
          Authorization: `Bearer ${cfg.serviceRoleKey}`
        }
      });
      if (!delRes.ok) {
        return res.status(500).json({ error: '계정 삭제 중 오류가 발생했습니다.' });
      }
      return res.status(200).json({ deleted: true });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
