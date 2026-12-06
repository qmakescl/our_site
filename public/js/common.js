const SESSION_KEY = 'psy_auth_session';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session, remember = true) {
  const serialized = JSON.stringify(session);
  if (remember) {
    localStorage.setItem(SESSION_KEY, serialized);
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, serialized);
    localStorage.removeItem(SESSION_KEY);
  }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export async function apiFetch(path, options = {}) {
  const session = getSession();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('다운로드에 실패했습니다.');
    return res.text();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `요청 오류 (${res.status})`);
  }
  return data;
}

export function renderHeader(activePage = '') {
  const header = document.getElementById('site-header');
  if (!header) return;
  const session = getSession();

  header.innerHTML = `
    <div class="header-inner">
      <a class="brand" href="/index.html">마음 자기점검</a>
      <nav class="nav-links">
        <a href="/assess.html" ${activePage === 'assess' ? 'style="font-weight:700"' : ''}>검사하기</a>
        <a href="/results.html" ${activePage === 'results' ? 'style="font-weight:700"' : ''}>결과·기록</a>
        <a href="/admin.html" ${activePage === 'admin' ? 'style="font-weight:700"' : ''}>관리자</a>
        ${
          session
            ? `<button id="logout-btn" class="btn btn-secondary" style="padding:6px 10px;font-size:0.85rem;">로그아웃</button>`
            : `<a href="/auth.html" class="btn" style="padding:6px 12px;font-size:0.85rem;color:#fff;">로그인</a>`
        }
      </nav>
    </div>
  `;

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearSession();
      window.location.href = '/index.html';
    });
  }
}

export function renderFooter() {
  const footer = document.getElementById('site-footer');
  if (!footer) return;
  footer.innerHTML = `
    <hr style="border:none;border-top:1px solid var(--border);margin-bottom:12px;" />
    <p>본 서비스는 의학적 진단이나 치료를 제공하지 않는 자기이해 참고 도구입니다.</p>
    <p>운영: 연구실명(미정 · 확인 필요) · 문의: 공식 이메일(미정 · 확인 필요)</p>
  `;
}
