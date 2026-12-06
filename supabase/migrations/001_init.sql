-- PRD v0.1 기반 초기 스키마, CHECK 제약 및 RLS(행 수준 보안) 정책
-- 개인정보 최소 수집: 전화번호·실명·학번 컬럼 없음

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. 사용자 프로필 (Supabase Auth auth.users와 1:1 연결)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'staff', 'admin')),
  age_or_group TEXT NOT NULL CHECK (char_length(age_or_group) BETWEEN 1 AND 30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. 개인정보 수집·이용 동의 기록 (F2-N)
CREATE TABLE IF NOT EXISTS public.consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  agreed BOOLEAN NOT NULL CHECK (agreed = TRUE),
  policy_version TEXT NOT NULL DEFAULT 'v0.1',
  agreed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. 측정 척도 정의 (F1-2a, F1-2b)
CREATE TABLE IF NOT EXISTS public.scales (
  id TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT 'scale-v1',
  title TEXT NOT NULL,
  citation TEXT NOT NULL,
  description TEXT NOT NULL,
  min_score INT NOT NULL DEFAULT 0,
  max_score INT NOT NULL DEFAULT 3 CHECK (max_score >= min_score),
  items JSONB NOT NULL,
  -- items 예시: [{"index": 1, "text": "...", "reverse": false, "is_crisis_item": false}]
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, version)
);

-- 4. 시점별 검사 응답 및 합계 점수 (F1-1, F1-3, F5-4)
CREATE TABLE IF NOT EXISTS public.responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  scale_id TEXT NOT NULL,
  scale_version TEXT NOT NULL,
  time_point INT NOT NULL CHECK (time_point >= 1),
  answers JSONB NOT NULL,
  total_score INT NOT NULL CHECK (total_score >= 0),
  crisis_triggered BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (scale_id, scale_version) REFERENCES public.scales(id, version)
);

-- 5. 익명화된 결과 공유 스냅샷 (F4-1c)
CREATE TABLE IF NOT EXISTS public.shared_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  response_id UUID NOT NULL REFERENCES public.responses(id) ON DELETE CASCADE,
  included_sections JSONB NOT NULL,
  snapshot JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS(행 수준 보안) 활성화
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_results ENABLE ROW LEVEL SECURITY;

-- 일반 사용자 본인 행 조회 정책 (서버 API는 service_role 키로 접근)
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "consents_select_own" ON public.consents
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "scales_select_active" ON public.scales
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "responses_select_own" ON public.responses
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "shared_select_own" ON public.shared_results
  FOR SELECT USING (auth.uid() = user_id);

-- 초기 샘플 척도 (PRD 4절 손계산 예시 기준 더미 척도 — 실제 척도 확정 후 관리자 화면에서 교체)
INSERT INTO public.scales (id, version, title, citation, description, min_score, max_score, items, is_active)
VALUES (
  'sample-check',
  'scale-v1',
  '자기점검 샘플 척도 (예시)',
  '출처: 미정(확인 필요) — PRD v0.1 4절 손계산 예시용 기본 템플릿',
  '최근 2주간의 상태를 0(전혀 아님)~3(거의 매일)으로 응답하는 자기이해용 샘플 척도입니다. 본 결과는 의학적 진단이 아닙니다.',
  0,
  3,
  '[
    {"index": 1, "text": "일상 활동에 대한 흥미나 즐거움이 줄어들었다.", "reverse": false, "is_crisis_item": false},
    {"index": 2, "text": "기분이 가라앉거나 우울하거나 희망이 없다고 느꼈다.", "reverse": false, "is_crisis_item": false},
    {"index": 3, "text": "잠들기 어렵거나 자주 깨거나 너무 많이 잤다.", "reverse": false, "is_crisis_item": false},
    {"index": 4, "text": "피곤하거나 기운이 없다고 느꼈다.", "reverse": false, "is_crisis_item": false},
    {"index": 5, "text": "식욕이 줄었거나 과식을 했다.", "reverse": false, "is_crisis_item": false},
    {"index": 6, "text": "자신에 대해 부정적으로 느꼈다.", "reverse": false, "is_crisis_item": false},
    {"index": 7, "text": "집중하기가 어려웠다.", "reverse": false, "is_crisis_item": false},
    {"index": 8, "text": "움직임이나 말이 평소보다 느리거나 초조했다.", "reverse": false, "is_crisis_item": false},
    {"index": 9, "text": "자신을 해치거나 죽는 것이 낫겠다는 생각을 했다.", "reverse": false, "is_crisis_item": true}
  ]'::jsonb,
  TRUE
)
ON CONFLICT (id, version) DO NOTHING;
