import { apiFetch, escapeHtml, getSession, renderFooter, renderHeader } from '/js/common.js';

renderHeader('assess');
renderFooter();

let scales = [];
let activeScale = null;

const modeBanner = document.getElementById('mode-banner');
const scaleSelect = document.getElementById('scale-select');
const scaleMeta = document.getElementById('scale-meta');
const introSection = document.getElementById('intro-section');
const questionsSection = document.getElementById('questions-section');
const questionsContainer = document.getElementById('questions-container');
const progressText = document.getElementById('progress-text');
const errorBox = document.getElementById('assess-error');

function renderScaleMeta(scale) {
  scaleMeta.innerHTML = `
    <p style="margin:0 0 6px;"><strong>${escapeHtml(scale.title)}</strong> (${escapeHtml(scale.version)})</p>
    <p style="margin:0 0 6px;">${escapeHtml(scale.description)}</p>
    <p class="muted" style="margin:0;">${escapeHtml(scale.citation)}</p>
  `;
}

function getOptionsForScale(scale) {
  if (Array.isArray(scale.options) && scale.options.length > 0) {
    return scale.options;
  }
  const min = Number(scale.min_score ?? 0);
  const max = Number(scale.max_score ?? 3);
  const opts = [];
  for (let v = min; v <= max; v++) {
    opts.push({ value: v, label: `${v}점` });
  }
  return opts;
}

function renderQuestions(scale) {
  document.getElementById('active-scale-title').textContent = scale.title;
  const options = getOptionsForScale(scale);

  questionsContainer.innerHTML = scale.items
    .map(
      (item, idx) => `
      <div class="question-card">
        <div class="question-title">${idx + 1}. ${escapeHtml(item.text)}</div>
        <div class="options-grid">
          ${options
            .map(
              (opt) => `
            <label class="option-label">
              <input type="radio" name="q_${idx}" value="${opt.value}" />
              <span>${escapeHtml(opt.label)}</span>
            </label>
          `
            )
            .join('')}
        </div>
      </div>
    `
    )
    .join('');

  updateProgress();
  questionsContainer.addEventListener('change', updateProgress);
}

function updateProgress() {
  if (!activeScale) return;
  const total = activeScale.items.length;
  let answered = 0;
  for (let i = 0; i < total; i++) {
    if (document.querySelector(`input[name="q_${i}"]:checked`)) answered++;
  }
  progressText.textContent = `${answered} / ${total} 문항`;
}

async function init() {
  const session = getSession();
  if (!session) {
    modeBanner.innerHTML =
      '현재 <strong>방문자 모드(저장 안 함)</strong>입니다. 응답은 브라우저·서버에 저장되지 않고 즉시 점수만 표시됩니다.';
    modeBanner.classList.remove('hidden');
  }

  try {
    const data = await apiFetch('/api/scales');
    scales = data.scales || [];
    scaleSelect.innerHTML = scales
      .map((s, idx) => `<option value="${idx}">${escapeHtml(s.title)} (${escapeHtml(s.version)})</option>`)
      .join('');
    activeScale = scales[0];
    if (activeScale) renderScaleMeta(activeScale);
  } catch (err) {
    scaleMeta.textContent = `척도를 불러오지 못했습니다: ${err.message}`;
  }
}

scaleSelect.addEventListener('change', () => {
  activeScale = scales[Number(scaleSelect.value)];
  if (activeScale) renderScaleMeta(activeScale);
});

document.getElementById('start-btn').addEventListener('click', () => {
  if (!activeScale) return;
  renderQuestions(activeScale);
  introSection.classList.add('hidden');
  questionsSection.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

document.getElementById('back-btn').addEventListener('click', () => {
  questionsSection.classList.add('hidden');
  introSection.classList.remove('hidden');
});

document.getElementById('assess-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.classList.add('hidden');

  const answers = [];
  for (let i = 0; i < activeScale.items.length; i++) {
    const checked = document.querySelector(`input[name="q_${i}"]:checked`);
    if (!checked) {
      errorBox.textContent = `${i + 1}번 문항에 응답해 주세요.`;
      errorBox.classList.remove('hidden');
      return;
    }
    answers.push(Number(checked.value));
  }

  const submitBtn = document.getElementById('submit-btn');
  submitBtn.disabled = true;

  try {
    const result = await apiFetch('/api/submit', {
      method: 'POST',
      body: JSON.stringify({
        scale_id: activeScale.id,
        scale_version: activeScale.version,
        answers
      })
    });
    sessionStorage.setItem('psy_latest_result', JSON.stringify(result));
    window.location.href = '/results.html';
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
  }
});

init();
