import { apiFetch, escapeHtml, getSession, renderFooter, renderHeader } from '/js/common.js';

renderHeader('admin');
renderFooter();

const guard = document.getElementById('admin-guard');
const guardMsg = document.getElementById('guard-message');
const dashboard = document.getElementById('admin-dashboard');

async function loadStats() {
  const data = await apiFetch('/api/admin/stats');
  const container = document.getElementById('stats-container');

  if (!data.stats_by_scale || data.stats_by_scale.length === 0) {
    container.innerHTML = '<p class="muted">아직 저장된 응답 데이터가 없습니다.</p>';
    return;
  }

  container.innerHTML = `
    <p class="muted">총 응답 수: ${data.total_responses}건 · 위기 문항 해당: ${data.crisis_count}건</p>
    <table>
      <thead>
        <tr><th>척도</th><th>N</th><th>평균(M)</th><th>표준편차(SD)</th><th>최소~최대</th><th>점수 빈도</th></tr>
      </thead>
      <tbody>
        ${data.stats_by_scale
          .map(
            (s) => `
          <tr>
            <td>${escapeHtml(s.scale)}</td>
            <td>${s.count}</td>
            <td>${s.mean}</td>
            <td>${s.sd}</td>
            <td>${s.min} ~ ${s.max}</td>
            <td>${escapeHtml(JSON.stringify(s.frequencies))}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

async function loadUsers() {
  const data = await apiFetch('/api/admin/users');
  const container = document.getElementById('users-container');
  const users = data.users || [];

  if (users.length === 0) {
    container.innerHTML = '<p class="muted">가입된 회원이 없습니다.</p>';
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr><th>가명 ID</th><th>역할</th><th>연령대/나이</th><th>가입일</th><th>권한 변경(관리자 전용)</th></tr>
      </thead>
      <tbody>
        ${users
          .map(
            (u) => `
          <tr>
            <td><code>${escapeHtml(u.anon_id)}</code></td>
            <td>${escapeHtml(u.role)}</td>
            <td>${escapeHtml(u.age_or_group)}</td>
            <td>${new Date(u.created_at).toLocaleDateString('ko-KR')}</td>
            <td>
              <select class="role-select form-control" data-user-id="${escapeHtml(u.id)}" style="padding:4px 8px;">
                <option value="user" ${u.role === 'user' ? 'selected' : ''}>user</option>
                <option value="staff" ${u.role === 'staff' ? 'selected' : ''}>staff</option>
                <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option>
              </select>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  document.querySelectorAll('.role-select').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const userId = e.target.dataset.userId;
      const role = e.target.value;
      try {
        await apiFetch('/api/admin/users', {
          method: 'PATCH',
          body: JSON.stringify({ user_id: userId, role })
        });
        alert('권한이 변경되었습니다.');
      } catch (err) {
        alert(`권한 변경 실패: ${err.message}`);
        await loadUsers();
      }
    });
  });
}

async function init() {
  const session = getSession();
  if (!session) {
    guardMsg.textContent = '관리자·스태프 계정으로 로그인이 필요합니다.';
    guard.classList.remove('hidden');
    return;
  }

  try {
    await Promise.all([loadStats(), loadUsers()]);
    dashboard.classList.remove('hidden');
  } catch (err) {
    guardMsg.textContent = err.message;
    guard.classList.remove('hidden');
  }
}

document.getElementById('download-csv-btn').addEventListener('click', async () => {
  try {
    const csv = await apiFetch('/api/admin/export');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `responses_anonymized_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    alert(err.message);
  }
});

document.getElementById('refresh-btn').addEventListener('click', () => {
  loadStats();
  loadUsers();
});

document.getElementById('scale-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('scale-msg');
  msg.textContent = '';

  try {
    const items = JSON.parse(document.getElementById('scale-items').value);
    await apiFetch('/api/admin/scales', {
      method: 'POST',
      body: JSON.stringify({
        id: document.getElementById('scale-id').value.trim(),
        version: document.getElementById('scale-version').value.trim(),
        title: document.getElementById('scale-title').value.trim(),
        citation: document.getElementById('scale-citation').value.trim(),
        description: document.getElementById('scale-desc').value.trim(),
        min_score: Number(document.getElementById('scale-min').value),
        max_score: Number(document.getElementById('scale-max').value),
        items
      })
    });
    msg.textContent = '척도가 성공적으로 저장되었습니다.';
  } catch (err) {
    msg.textContent = `저장 실패: ${err.message}`;
  }
});

init();
