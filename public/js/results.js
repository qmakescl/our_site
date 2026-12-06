import { apiFetch, clearSession, escapeHtml, getSession, renderFooter, renderHeader } from '/js/common.js';

renderHeader('results');
renderFooter();

const crisisBanner = document.getElementById('crisis-banner');
let myResponses = [];

function renderCrisisBanner(guidance) {
  if (!guidance) return;
  crisisBanner.innerHTML = `
    <h2>${escapeHtml(guidance.title)}</h2>
    <p style="margin:0 0 8px;">${escapeHtml(guidance.message)}</p>
    <ul class="crisis-list">
      ${guidance.contacts
        .map(
          (c) =>
            `<li><strong>${escapeHtml(c.name)}</strong>: ${escapeHtml(c.number)} (${escapeHtml(c.note)})</li>`
        )
        .join('')}
    </ul>
  `;
  crisisBanner.classList.remove('hidden');
}

function renderTodayResult(latest) {
  const container = document.getElementById('today-content');
  if (!latest) return;

  container.innerHTML = `
    <p><strong>척도:</strong> ${escapeHtml(latest.scale_title || latest.scale_id)} (${escapeHtml(latest.scale_version || 'scale-v1')})</p>
    <div class="score-display">합계 ${escapeHtml(latest.total_score)}점</div>
    <div class="notice-box">${escapeHtml(latest.non_diagnosis_notice)}</div>
    <p class="muted">${
      latest.saved
        ? `시점(time point) #${escapeHtml(latest.response?.time_point)} 기록으로 저장되었습니다.`
        : '방문자 모드이므로 이 응답은 서버에 저장되지 않았습니다.'
    }</p>
    <div class="btn-row">
      <a href="/assess.html" class="btn btn-secondary">다른 검사 진행하기</a>
    </div>
  `;

  if (latest.crisis_triggered && latest.crisis_guidance) {
    renderCrisisBanner(latest.crisis_guidance);
  }
}

function renderHistorySvg(responses) {
  if (responses.length === 0) return '<p class="muted">저장된 누적 기록이 없습니다.</p>';

  const width = 560;
  const height = 200;
  const pad = 32;
  const maxScore = Math.max(...responses.map((r) => r.total_score), 10);
  const stepX = responses.length > 1 ? (width - pad * 2) / (responses.length - 1) : 0;

  const points = responses.map((r, i) => {
    const x = responses.length === 1 ? width / 2 : pad + i * stepX;
    const y = height - pad - (r.total_score / maxScore) * (height - pad * 2);
    return { x, y, r };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return `
    <div style="width:100%;overflow-x:auto;">
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;max-width:560px;height:auto;border:1px solid var(--border);border-radius:8px;background:#fff;">
        <polyline fill="none" stroke="#2563eb" stroke-width="2.5" points="${polyline}" />
        ${points
          .map(
            (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#2563eb" />
          <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" font-size="11" fill="#1b2430">${p.r.total_score}</text>
          <text x="${p.x}" y="${height - 10}" text-anchor="middle" font-size="10" fill="#5a6577">T${p.r.time_point}</text>
        `
          )
          .join('')}
      </svg>
    </div>
    <div class="table-wrap" style="margin-top:12px;">
      <table>
        <thead>
          <tr><th>시점(Time Point)</th><th>척도</th><th>합계 점수</th><th>기록 일시</th></tr>
        </thead>
        <tbody>
          ${responses
            .map(
              (r) => `
            <tr>
              <td>T${escapeHtml(r.time_point)}</td>
              <td>${escapeHtml(r.scale_id)} (${escapeHtml(r.scale_version)})</td>
              <td><strong>${escapeHtml(r.total_score)}점</strong></td>
              <td>${new Date(r.created_at).toLocaleString('ko-KR')}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderShareUI(responses) {
  const container = document.getElementById('share-content');
  if (responses.length === 0) {
    container.innerHTML = '<p class="muted">공유할 저장 기록이 없습니다. 로그인 후 검사를 진행해 주세요.</p>';
    return;
  }

  const latest = responses[responses.length - 1];
  container.innerHTML = `
    <p class="muted">개인식별정보(이메일·아이디)는 제외되며, 선택한 범위만 공유 링크에 포함됩니다.</p>
    <div class="form-group">
      <label style="font-weight:400;"><input id="share-score" type="checkbox" checked /> 최근 합계 점수 (T${latest.time_point}: ${latest.total_score}점)</label>
      <label style="font-weight:400;"><input id="share-history" type="checkbox" /> 시점별 누적 점수 추이 포함</label>
    </div>
    <button id="create-share-btn" class="btn" type="button">공유 링크 생성</button>
    <div id="share-result" class="notice-box hidden" style="margin-top:12px;word-break:break-all;"></div>
  `;

  document.getElementById('create-share-btn').addEventListener('click', async () => {
    const includeScore = document.getElementById('share-score').checked;
    const includeHistory = document.getElementById('share-history').checked;
    const box = document.getElementById('share-result');
    try {
      const data = await apiFetch('/api/share', {
        method: 'POST',
        body: JSON.stringify({
          response_id: latest.id,
          included_sections: { total_score: includeScore, history: includeHistory }
        })
      });
      const shareUrl = `${window.location.origin}/results.html?share=${encodeURIComponent(data.token)}`;
      box.innerHTML = `공유 링크 (만료: ${new Date(data.expires_at).toLocaleDateString('ko-KR')}): <a href="${shareUrl}">${escapeHtml(shareUrl)}</a>`;
      box.classList.remove('hidden');
    } catch (err) {
      box.textContent = err.message;
      box.classList.remove('hidden');
    }
  });
}

function renderFeedbackList(list) {
  const container = document.getElementById('feedback-content');
  if (!list || list.length === 0) {
    container.innerHTML = '<p class="muted">표시할 피드백이 없습니다.</p>';
    return;
  }
  container.innerHTML = list
    .map(
      (f) => `
      <div class="question-card">
        <div><strong>T${escapeHtml(f.time_point)} · ${escapeHtml(f.scale_id)} (${escapeHtml(f.total_score)}점)</strong></div>
        <p style="margin:6px 0 0;">${escapeHtml(f.note)}</p>
      </div>
    `
    )
    .join('');
}

async function loadSharedView(token) {
  document.getElementById('result-tabs-wrap').classList.add('hidden');
  const sharedView = document.getElementById('shared-view');
  sharedView.classList.remove('hidden');
  try {
    const data = await apiFetch(`/api/share?token=${encodeURIComponent(token)}`);
    const snap = data.snapshot;
    sharedView.innerHTML = `
      <h1>공유된 자기점검 결과 (익명)</h1>
      <div class="notice-box">${escapeHtml(data.non_diagnosis_notice)}</div>
      <p><strong>척도:</strong> ${escapeHtml(snap.scale_id)} (${escapeHtml(snap.scale_version)}) · 시점 T${escapeHtml(snap.time_point)}</p>
      ${snap.total_score !== undefined ? `<div class="score-display">합계 ${escapeHtml(snap.total_score)}점</div>` : ''}
      ${Array.isArray(snap.history) ? renderHistorySvg(snap.history) : ''}
    `;
  } catch (err) {
    sharedView.innerHTML = `<p class="error-text">${escapeHtml(err.message)}</p>`;
  }
}

function setupTabs() {
  const btns = document.querySelectorAll('.tab-btn[data-tab]');
  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      btns.forEach((b) => b.classList.toggle('active', b.dataset.tab === target));
      ['today', 'history', 'share', 'feedback'].forEach((name) => {
        document.getElementById(`pane-${name}`).classList.toggle('hidden', name !== target);
      });
    });
  });
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const shareToken = params.get('share');
  if (shareToken) {
    return loadSharedView(shareToken);
  }

  setupTabs();

  const latestRaw = sessionStorage.getItem('psy_latest_result');
  if (latestRaw) {
    try {
      renderTodayResult(JSON.parse(latestRaw));
    } catch {
      // ignore
    }
  }

  const session = getSession();
  if (!session) {
    document.getElementById('history-content').innerHTML =
      '<p class="muted">로그인한 회원만 시점별 누적 보고서를 이용할 수 있습니다. <a href="/auth.html">로그인하기</a></p>';
    document.getElementById('share-content').innerHTML =
      '<p class="muted">로그인한 회원만 결과 공유 기능을 이용할 수 있습니다.</p>';
    document.getElementById('feedback-content').innerHTML =
      '<p class="muted">로그인한 회원만 피드백 목록을 조회할 수 있습니다.</p>';
    return;
  }

  document.getElementById('account-danger').classList.remove('hidden');
  try {
    const data = await apiFetch('/api/results');
    myResponses = data.responses || [];
    document.getElementById('history-content').innerHTML = renderHistorySvg(myResponses);
    renderShareUI(myResponses);
    renderFeedbackList(data.feedback_list || []);
    if (data.crisis_guidance) {
      renderCrisisBanner(data.crisis_guidance);
    }
  } catch (err) {
    document.getElementById('history-content').innerHTML = `<p class="error-text">${escapeHtml(err.message)}</p>`;
  }
}

document.getElementById('print-btn').addEventListener('click', () => window.print());

document.getElementById('delete-account-btn').addEventListener('click', async () => {
  if (!confirm('정말 회원 탈퇴하시겠습니까? 모든 응답 기록이 즉시 삭제되며 복구할 수 없습니다.')) {
    return;
  }
  try {
    await apiFetch('/api/account', { method: 'DELETE' });
    clearSession();
    alert('계정과 모든 데이터가 즉시 삭제되었습니다.');
    window.location.href = '/index.html';
  } catch (err) {
    alert(err.message);
  }
});

init();
