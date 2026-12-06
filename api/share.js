import crypto from 'node:crypto';
import { NON_DIAGNOSIS_NOTICE } from '../lib/scoring.js';
import { readJsonBody, requireAuth, supabaseRest } from './_supabase.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const token = req.query?.token || new URL(req.url, 'http://localhost').searchParams.get('token');
    if (!token) {
      return res.status(400).json({ error: '공유 토큰이 필요합니다.' });
    }

    try {
      const rows = await supabaseRest(
        `shared_results?token=eq.${encodeURIComponent(token)}&limit=1&select=snapshot,included_sections,expires_at,created_at`,
        { useServiceRole: true }
      );
      if (!rows || rows.length === 0) {
        return res.status(404).json({ error: '공유된 결과를 찾을 수 없습니다.' });
      }
      const item = rows[0];
      if (new Date(item.expires_at) < new Date()) {
        return res.status(410).json({ error: '만료된 공유 링크입니다.' });
      }
      return res.status(200).json({
        snapshot: item.snapshot,
        included_sections: item.included_sections,
        expires_at: item.expires_at,
        non_diagnosis_notice: NON_DIAGNOSIS_NOTICE
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    const user = await requireAuth(req, res);
    if (!user) return;

    try {
      const body = await readJsonBody(req);
      const { response_id, included_sections = { total_score: true, history: false } } = body;
      if (!response_id) {
        return res.status(400).json({ error: 'response_id가 필요합니다.' });
      }

      const targetRows = await supabaseRest(
        `responses?id=eq.${encodeURIComponent(response_id)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
        { useServiceRole: true }
      );
      if (!targetRows || targetRows.length === 0) {
        return res.status(404).json({ error: '본인의 응답 기록만 공유할 수 있습니다.' });
      }
      const target = targetRows[0];

      // 개인식별정보(이메일·user_id 등) 완전 제외
      const snapshot = {
        scale_id: target.scale_id,
        scale_version: target.scale_version,
        time_point: target.time_point,
        created_at: target.created_at
      };

      if (included_sections.total_score) {
        snapshot.total_score = target.total_score;
      }

      if (included_sections.history) {
        const all = await supabaseRest(
          `responses?user_id=eq.${encodeURIComponent(user.id)}&scale_id=eq.${encodeURIComponent(target.scale_id)}&order=time_point.asc&select=time_point,total_score,created_at`,
          { useServiceRole: true }
        );
        snapshot.history = all;
      }

      const token = crypto.randomBytes(16).toString('hex');
      const days = Number(process.env.SHARE_EXPIRY_DAYS || 7);
      const expiresAt = new Date(Date.now() + days * 86400 * 1000).toISOString();

      await supabaseRest('shared_results', {
        method: 'POST',
        body: {
          token,
          user_id: user.id,
          response_id: target.id,
          included_sections,
          snapshot,
          expires_at: expiresAt
        },
        useServiceRole: true
      });

      return res.status(201).json({ token, expires_at: expiresAt });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
