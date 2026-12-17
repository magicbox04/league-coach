# LoL Coach — 개인용 롤 코칭 웹앱

나 혼자 쓰는 리그 오브 레전드 통계 + AI 코치 앱.
목표: 어떤 판을 잘했고 어떤 판을 못했는지, 왜 그랬는지, 다음 판에 무엇을 고칠지 알려준다.

## 스택
- Next.js 15 (App Router) + TypeScript 5 (TS 7은 Next 15와 호환 안 됨, 올리지 말 것)
- DB: Node 내장 `node:sqlite` (네이티브 빌드 없음, Node >= 22.13)
- 차트: Recharts
- AI 코칭: Anthropic SDK (Claude API)
- 테스트: Vitest(유닛), Playwright(E2E)

## 명령어
- `npm run dev`: 개발 서버
- `npm run build`: 프로덕션 빌드 (E2E 전에 필요)
- `npm run typecheck`: 타입 체크
- `npm test`: 유닛 테스트
- `CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`: E2E 테스트 (시스템 Chrome 사용 시)
- Windows(이 PC): `CHROME_PATH="C:/Program Files (x86)/Google/Chrome/Application/chrome.exe" npm run test:e2e` (Playwright 번들 브라우저 대신 시스템 Chrome 사용)

## 구조
- `src/lib/riot/`: Riot API 클라이언트 (account-v1, match-v5, timeline)
- `src/lib/db/`: SQLite 저장소
- `src/lib/metrics/`: 경기 지표 계산 (순수 함수)
- `src/lib/coach/`: Claude API 코칭
- `src/app/`: 페이지와 API 라우트
- `tests/unit/`, `tests/e2e/`, `tests/fixtures/`: 테스트, 녹화된 Riot 응답

## 설계 원칙
- **숫자는 코드가, 해석은 AI가.** 지표는 `metrics/`에서 계산하고 Claude에는 요약 지표만 보낸다. 원본 match/timeline JSON을 프롬프트에 넣지 않는다.
- **Riot API는 아껴 쓴다.** 개인 키 한도는 1초 20회, 2분 100회. 받은 경기는 DB에 저장하고 이미 있는 matchId는 다시 호출하지 않는다. 429면 `Retry-After`만큼 기다린다.
- 지역 라우팅(americas/asia/europe/sea)은 `RIOT_PLATFORM`에서 자동으로 정한다.
- AI 코칭 결과도 DB에 캐시한다. 같은 판을 다시 분석하지 않는다.
- 지표 계산은 부수효과 없는 순수 함수로 만들어 유닛 테스트하기 쉽게 한다.

## 마일스톤
1. M0 스캐폴드 + 테스트 환경
2. M1 Riot API 클라이언트 (레이트 리밋, 429 재시도)
3. M2 SQLite 저장 + 증분 동기화
4. M3 지표 계산: KDA, 분당 CS, 10/15분 CS·골드·XP 상대 라이너 대비 차이, 분당 시야, 데스 시각·위치, 골드 리드 그래프
5. M4 경기 목록 / 상세 UI
6. M5 판별 AI 코칭 (잘한 점 / 못한 점 / 다음 판에 신경 쓸 것 1가지)
7. M6 주간 리포트, 챔피언별·상대별 분석, 내 평균 대비 비교

## 작업 규칙 (반드시 지킬 것)

### 커밋
- **자주 커밋한다.** 논리적 단위 하나(함수 하나, 화면 하나, 버그 하나)가 끝나면 커밋한다. 여러 기능을 한 커밋에 섞지 않는다.
- **커밋하기 전에 반드시 사용자에게 말한다.** 무엇을 커밋하는지, 커밋 메시지, 테스트 결과를 먼저 알린 뒤 커밋한다.
- 커밋 메시지는 Conventional Commits 형식(`feat:`, `fix:`, `test:`, `refactor:`, `chore:`)으로, 한국어 설명을 쓴다.

### 커밋 전 코드 리뷰
커밋 전에 `git diff --staged`를 직접 리뷰하고, 아래 항목을 덜어낸 뒤 커밋한다.
- 안 쓰는 코드, import, 변수, 파일, 의존성
- 디버그용 `console.log`, 주석 처리된 코드, 남은 TODO
- 중복 로직 (기존 유틸이 있으면 재사용)
- 필요 이상으로 복잡한 추상화
- API 키나 개인 정보가 코드, 로그, 테스트 픽스처에 들어갔는지
리뷰에서 무엇을 덜어냈는지 커밋 알림에 한 줄로 적는다.

### 테스트
- **마일스톤마다** 다음 단계로 넘어가기 전에 전부 통과해야 한다:
  `npm run typecheck` → `npm test` → `npm run build` → `npm run test:e2e`
- 통과 결과(통과 수/전체 수)를 사용자에게 보고한다. 실패하면 고치기 전에는 다음 마일스톤으로 넘어가지 않는다.
- 새 로직에는 유닛 테스트를 같이 쓴다. 특히 `metrics/`와 레이트 리미터.
- 테스트는 실제 Riot API나 Claude API를 호출하지 않는다. `tests/fixtures/`의 녹화 응답이나 목 서버를 쓴다.
- 화면이 추가되면 E2E 테스트도 추가한다.

## 보안
- `.env`는 절대 커밋하지 않는다. 새 환경 변수는 `.env.example`에 추가한다.
- API 키를 로그나 에러 메시지에 출력하지 않는다.
- Riot API와 Claude API 호출은 서버 쪽(API 라우트, 서버 컴포넌트)에서만 한다. 키를 클라이언트로 보내지 않는다.
