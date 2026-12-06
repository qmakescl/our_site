import { SAMPLE_SCALE } from '../lib/sample-scale.js';
import { getPublicConfig, getSupabaseConfig, supabaseRest } from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const publicCfg = getPublicConfig();
  const { configured } = getSupabaseConfig();

  if (!configured) {
    return res.status(200).json({
      mode: 'demo',
      authConfig: publicCfg,
      scales: [SAMPLE_SCALE]
    });
  }

  try {
    const scales = await supabaseRest(
      'scales?is_active=eq.true&order=created_at.desc&select=id,version,title,citation,description,min_score,max_score,items',
      { useServiceRole: true }
    );
    return res.status(200).json({
      mode: 'live',
      authConfig: publicCfg,
      scales: scales.length > 0 ? scales : [SAMPLE_SCALE]
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
