/**
 * Supabase REST / Auth 경량 클라이언트 (외부 의존성 없음).
 * SUPABASE_SERVICE_ROLE_KEY는 서버 환경 변수에만 존재합니다.
 */

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || '';
  const anonKey = process.env.SUPABASE_ANON_KEY || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return {
    configured: Boolean(url && anonKey && serviceRoleKey),
    url: url.replace(/\/$/, ''),
    anonKey,
    serviceRoleKey
  };
}

export function getPublicConfig() {
  const { url, anonKey, configured } = getSupabaseConfig();
  return {
    configured,
    supabaseUrl: url,
    supabaseAnonKey: anonKey
  };
}

export async function supabaseRest(path, { method = 'GET', body, headers = {}, useServiceRole = true } = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg.configured) {
    throw new Error('Supabase 환경 변수가 설정되지 않았습니다.');
  }

  const key = useServiceRole ? cfg.serviceRoleKey : cfg.anonKey;
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const err = new Error(data?.message || `Supabase REST 오류 (${res.status})`);
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

export async function getAuthenticatedUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const cfg = getSupabaseConfig();
  if (!cfg.configured) return null;

  const userRes = await fetch(`${cfg.url}/auth/v1/user`, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token}`
    }
  });
  if (!userRes.ok) return null;

  const authUser = await userRes.json();
  if (!authUser?.id) return null;

  const profiles = await supabaseRest(
    `users?id=eq.${encodeURIComponent(authUser.id)}&select=id,role,age_or_group`,
    { useServiceRole: true }
  );
  const profile = Array.isArray(profiles) && profiles.length > 0 ? profiles[0] : null;

  return {
    id: authUser.id,
    email: authUser.email || '',
    role: profile?.role || 'user',
    age_or_group: profile?.age_or_group || null,
    hasProfile: Boolean(profile)
  };
}

export async function requireAuth(req, res) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: '로그인이 필요합니다.' });
    return null;
  }
  return user;
}

export async function requireRole(req, res, allowedRoles) {
  const user = await requireAuth(req, res);
  if (!user) return null;
  if (!allowedRoles.includes(user.role)) {
    res.status(403).json({ error: '접근 권한이 없습니다.' });
    return null;
  }
  return user;
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}
