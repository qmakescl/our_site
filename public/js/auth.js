import { apiFetch, renderFooter, renderHeader, saveSession } from '/js/common.js';

renderHeader('auth');
renderFooter();

let authConfig = { configured: false, supabaseUrl: '', supabaseAnonKey: '' };

const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const resetForm = document.getElementById('reset-form');
const errorBox = document.getElementById('auth-error');
const alertBox = document.getElementById('auth-alert');

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove('hidden');
}

function clearMessages() {
  errorBox.classList.add('hidden');
  alertBox.classList.add('hidden');
}

function switchTab(tab) {
  clearMessages();
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-signup').classList.toggle('active', tab === 'signup');
  document.getElementById('tab-reset').classList.toggle('active', tab === 'reset');
  loginForm.classList.toggle('hidden', tab !== 'login');
  signupForm.classList.toggle('hidden', tab !== 'signup');
  resetForm.classList.toggle('hidden', tab !== 'reset');
}

document.getElementById('tab-login').addEventListener('click', () => switchTab('login'));
document.getElementById('tab-signup').addEventListener('click', () => switchTab('signup'));
document.getElementById('tab-reset').addEventListener('click', () => switchTab('reset'));

async function init() {
  try {
    const data = await apiFetch('/api/scales');
    authConfig = data.authConfig || authConfig;
    if (!authConfig.configured) {
      alertBox.textContent =
        '현재 데모 모드입니다. Supabase 환경 변수가 설정되지 않아 로그인 없이 체험하기만 가능합니다.';
      alertBox.classList.remove('hidden');
    }
  } catch {
    // ignore
  }
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessages();
  if (!authConfig.configured) {
    return showError('Supabase 환경 변수가 설정되지 않았습니다.');
  }

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const remember = document.getElementById('remember-me').checked;

  try {
    const res = await fetch(`${authConfig.supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: authConfig.supabaseAnonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      return showError(data.error_description || data.msg || '이메일 또는 비밀번호가 올바르지 않습니다.');
    }
    saveSession(data, remember);
    window.location.href = '/assess.html';
  } catch (err) {
    showError(err.message);
  }
});

signupForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessages();
  if (!authConfig.configured) {
    return showError('Supabase 환경 변수가 설정되지 않았습니다.');
  }
  const agreed = document.getElementById('consent-check').checked;
  if (!agreed) {
    return showError('개인정보 수집·이용 동의가 필요합니다.');
  }

  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const ageOrGroup = document.getElementById('signup-age').value.trim();

  try {
    const res = await fetch(`${authConfig.supabaseUrl}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        apikey: authConfig.supabaseAnonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      return showError(data.msg || data.error_description || '회원가입에 실패했습니다.');
    }

    if (data.access_token) {
      saveSession(data, true);
      await apiFetch('/api/account', {
        method: 'POST',
        body: JSON.stringify({ agreed: true, age_or_group: ageOrGroup })
      });
      window.location.href = '/assess.html';
    } else {
      alertBox.textContent = '이메일 인증 링크를 발송했습니다. 인증 후 로그인해 주세요.';
      alertBox.classList.remove('hidden');
    }
  } catch (err) {
    showError(err.message);
  }
});

resetForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessages();
  if (!authConfig.configured) {
    return showError('Supabase 환경 변수가 설정되지 않았습니다.');
  }
  const email = document.getElementById('reset-email').value.trim();
  try {
    const res = await fetch(`${authConfig.supabaseUrl}/auth/v1/recover`, {
      method: 'POST',
      headers: {
        apikey: authConfig.supabaseAnonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email })
    });
    if (!res.ok) {
      return showError('비밀번호 재설정 요청에 실패했습니다.');
    }
    alertBox.textContent = '비밀번호 재설정 안내 메일을 보냈습니다.';
    alertBox.classList.remove('hidden');
  } catch (err) {
    showError(err.message);
  }
});

init();
