# 마음 자기점검 (심리 자기점검·모니터링 웹서비스)

[PRD.md](file:///C:/Users/yoonani/Downloads/psy-workshop/our_site/PRD.md) (`v0.1`)를 기반으로 구현한 심리 자기점검 및 시점별(Daily-Weekly) 모니터링 웹서비스입니다.

> 본 서비스는 **의학적 진단 도구가 아니며**, 자기이해를 돕기 위한 참고 정보를 제공합니다.

## 주요 기능

- **방문자 (비로그인 체험)**: 척도 출처·설명 확인 후 1페이지 1척도 응답, 합계 점수 및 위기 문항(`>= 1점`) 해당 시 상담 안내(`109`, `1577-0199`) 즉시 표시 (DB 미저장)
- **일반사용자 (회원)**: 개인정보 수집·이용 동의 및 최소 정보(이메일·비밀번호·연령대, **전화번호 미수집**) 가입, 시점별(`time_point`) 누적 기록·SVG 그래프·인쇄(PDF), 범위 선택 익명 공유, 피드백 목록, 회원 탈퇴 즉시 삭제
- **관리자 · 스태프**: 전용 대시보드(`/admin.html`)에서 척도·문항 등록, 참여자 전체 기술통계(`N`, `M`, `SD`, 빈도) 조회, 개인식별정보 제외 CSV(UTF-8 BOM) 다운로드, 최고 관리자(`admin`)의 스태프·관리자 권한 부여

## 폴더 구조

```text
.
├── api/                  # Vercel Serverless Functions (제출, 결과, 공유, 계정, 관리자)
├── lib/                  # 공통 채점·검증·위기 감지·익명 CSV 내보내기 로직
├── public/               # 모바일(360px+)·PC 반응형 정적 프런트엔드
├── supabase/migrations/  # PostgreSQL 스키마, CHECK 제약 및 RLS 정책 (001_init.sql)
├── tests/                # Node.js 내장 테스트 (scoring.test.js)
├── server.js             # 로컬 개발 서버 (정적 파일 + /api/* 라우팅)
├── vercel.json           # Vercel 배포 설정 (서울 리전 icn1)
└── .env.example          # 환경 변수 예시
```

## 로컬에서 실행하기 (데모 모드)

별도 패키지 설치(`npm install`) 없이 Node.js 18 이상 환경에서 바로 실행할 수 있습니다.

```powershell
npm run dev
```

실행 후 브라우저에서 `http://localhost:3000`으로 접속하세요.
- Supabase 환경 변수가 없는 상태에서는 **로컬 데모 모드**로 동작하며, `로그인 없이 체험하기 (저장 안 함)`을 통해 샘플 척도 응답·채점·위기 안내 배너를 테스트할 수 있습니다.

## 단위 테스트 실행

```powershell
npm test
```

(`node --test tests/scoring.test.js` 실행 — PRD 4절 손계산 예시, 역문항 처리, 범위 검증, 위기 문항 감지, CSV 익명화 검증)

## Supabase 연동 및 관리자 계정 설정

회원가입·로그인·누적 기록·공유·관리자 대시보드를 사용하려면 Supabase 프로젝트가 필요합니다.

1. Supabase SQL Editor에서 [supabase/migrations/001_init.sql](file:///C:/Users/yoonani/Downloads/psy-workshop/our_site/supabase/migrations/001_init.sql)을 실행해 테이블, RLS 정책, 샘플 척도를 생성합니다.
2. [`.env.example`](file:///C:/Users/yoonani/Downloads/psy-workshop/our_site/.env.example)을 참고해 환경 변수(`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)를 설정합니다.
   - 주의: `SUPABASE_SERVICE_ROLE_KEY`는 서버(Vercel 환경 변수)에만 두고 브라우저에 노출하지 마세요.
3. 최초 최고 관리자(`admin`) 1명은 `/auth.html`에서 먼저 일반 회원가입을 진행한 뒤, Supabase SQL Editor에서 권한을 부여합니다:
   ```sql
   UPDATE public.users
   SET role = 'admin'
   WHERE id = '<가입한_사용자_UUID>';
   ```
4. 이후 해당 계정으로 로그인하고 `/admin.html`에 접속하면 척도 등록, 통계 확인, CSV 다운로드, 다른 스태프·관리자 권한 부여를 사용할 수 있습니다.
