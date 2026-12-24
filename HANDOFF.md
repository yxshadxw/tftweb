# 로컬 세션 인계 — 스킬 모션·연타·이펙트 (2026-12-24, 최신)

> 새 세션은 이 절부터 읽으세요. 아래 `HANDOFF.md — TFT 3D Arena` 이후는 이전 세션의 기록입니다.

## 바로 시작
- 브랜치: `claude/jolly-lamport-87eoz8` (`master`에 아직 병합 안 됨, PR 없음, 라이브 사이트에 배포 안 됨)
- 로컬 폴더에 커밋하지 않은 작업이 있으면 **먼저 커밋하거나 백업**한 뒤 브랜치를 바꾸세요. 새 폴더에 받는 편이 안전합니다.
```
git clone -b claude/jolly-lamport-87eoz8 https://github.com/yxshadxw/tftweb.git
cd tftweb
npm install --legacy-peer-deps
npm run dev
```
- `http://localhost:3000` 접속. 테스트용으로 `/?autostart=1&debug=1`을 쓰면 `window.__tft.engine` / `.scene`을 콘솔에서 다룰 수 있습니다.

## 사용자 요청과 목표
"스킬 모션 TFT와 똑같이 만들어" → "다 해"(연타 피해 나누기 + 스킬 이펙트 맞추기). 세 가지 모두 구현·푸시됨. 다음 단계는 사용자가 직접 플레이해 보고 다른 점을 알려 주면 그 챔피언부터 고치는 것.

## 구조
| 하고 싶은 일 | 고칠 곳 |
| --- | --- |
| 스킬에 쓰는 클립, 타격 시점, 고정 시간 | `tools/castmotion/spec.ts` 수정 → `npx tsx tools/castmotion/generate.ts` (`src/game/castSequenceData.ts`는 자동 생성이라 직접 수정 금지) |
| 타수, 간격, 피해 | `src/game/engine.ts`의 `castSpell` 챔피언별 분기. `seq(횟수, 초, 타격함수, { start, channel })`, `strikeFocus`, `hurt`, `hurtAll`, `fx` |
| 이펙트 모양과 색 | `src/game/skillFx.ts`의 `LOOKS[champId]` |

- `seq`로 미룬 타격은 `pendingHits`에 쌓이고 `tickPendingHits`가 처리합니다. `channel: true`는 기절하면 끊기고, 나머지(구역·투사체)는 유지됩니다. 시전자가 죽으면 모두 끝납니다.
- 지속 피해의 2틱째부터는 `dotTick`으로 마나·중첩 아이템을 다시 올리지 않습니다.
- 스킬 회복(잭스, 총검)은 `healFromSpellDamage`가 타격마다 계산합니다.
- 피해 숫자는 `applyDamage`가 0.1초 단위로 모아 `kind: 'number'` 이벤트로 보냅니다.
- `fx(..., { part })`의 `part`가 이펙트의 단계(`slam`, `zone` 등)를 고릅니다.
- `skillFx.ts`는 일반 블렌딩을 씁니다. 가산 블렌딩은 밝은 바닥에서 모두 흰색이 됩니다.

## 검증 방법
```
npm run lint
npx tsx tools/castmotion/check.ts
npm run build
```
- `check.ts`: 96명 시전 타이밍, 연타 분산, 기절·사망 중단. 마지막 결과 `champions=96 casts=960 fails=0`.
- `parity.mts <다른 체크아웃>`: 시전당 총 피해·회복 비교. 연타 분할 전(`72e60b9`)과 `cases=960 diffs=0`.
- `fxshots.mjs Ahri Yasuo:3`: 실제 게임에서 이펙트 캡처(사용법은 파일 첫머리, Playwright 별도 설치).
- `/tools/castmotion/preview.html?m=yasuo_truedamage2`: 모션을 프레임별로 보기(개발 서버).
- `dist/`, `dist-server/`는 git에 포함됩니다. 소스를 바꾸면 빌드 결과도 함께 커밋하세요.

## 확인하지 못한 것과 알려진 차이
- 실제 TFT 영상과의 비교, 멀티플레이, 모바일, 저사양 기기 성능은 미검증.
- 원본 이펙트 파일은 구할 수 없어 스킬 설명을 바탕으로 직접 만든 것입니다.
- 총 피해는 그대로지만 늦게 들어가는 스킬은 약해질 수 있음: 잔나 돌풍(45초, 전투는 기본 32초), 레나타(15초).
- 엘리스·가렌·럭스·니코·케넨·쉬바나는 공격 클립, 요릭은 특성 발동 클립을 사용. 렐은 두 스킬의 모션이 같음.

---

# HANDOFF.md — TFT 3D Arena (Set 19: 프리즘 투어) 인수인계서

작성일: 2026-12-24
프로젝트 경로: `C:\Users\taegy\.gemini\antigravity\scratch\tft-web`

## 1. 프로젝트 개요 및 실행 방법
- **스택:** Vite 8 + React 19 + TypeScript + Three.js (`modelviewer.lol/tft` Set 19 `.glb`/`.tex`/`.clip` 프록시 + Express/WebSocket 멀티플레이 서버)
- **의존성 설치:** `npm install --legacy-peer-deps --no-audit --no-fund`
  - 주의: 기본 `npm install`은 `esbuild@^0.25.0`과 `vite@8.4.4`의 `peerOptional esbuild@"^0.27.0 || ^0.28.0"` 충돌(`ERESOLVE`) 발생.
- **타입 체크 및 빌드:** `npm run lint && npm run build`
  - 마지막 실행 결과: **exit 0** (`2062ms`, Vite 경고 없음)
- **프로덕션 실행 (기본 포트 3000, 충돌 시 3099):**
  ```powershell
  $env:NODE_ENV='production'
  $env:PORT='3099'
  node dist-server/server.mjs
  ```

## 2. 이번 세션에서 완료된 변경 사항

### 게임플레이 / 규칙 (`src/game/rules.ts`, `src/game/engine.ts`, `src/game/types.ts`, `src/game/data.ts`)
- **판매가 공식 수정 (`rules.ts` `getUnitSellValue`):** 1코 3성 `7G → 9G`, 2코+ 3성 `cost*9-2 → cost*9-1`, 1코 4성 `21G → 27G`, 2코+ 4성 `cost*27-6 → cost*27-1`
- **PvE 전리품 가방 & 오브 등급 (`rules.ts` `generatePveLootPlan`):** 8종 재료 비복원 가방 적용(1단계 동일 재료 3개 이상 중복률 `2.20% → 0.00%`, `maxSameComp` 1~4단계 `1`), 단일 재료 오브 `rarity: 'common'`(회색) 보정
- **대기석 만석 합성 겹침 방지 (`engine.ts` `buyShopSlot`):** 전투 중 대기석 만석 상태에서 3번째 기물 구매 시 `runAutoMerges(true)`로 즉시 합성
- **실제 TFT식 타게팅 (`engine.ts` `pickCombatTarget`):** `lockedTargetUid` 기반 타깃 고정 + 최단거리 적 우선 추적
- **원거리 자동 후퇴(카이팅) 제거 (`engine.ts` `tickCombat`):** 원거리 챔피언이 좌하단 벽으로 밀려 뭉치던 원인(`nearestThreatDist < 1.85` 후퇴 분기) 삭제
- **충돌 반지름/밀림량 완화 (`rules.ts` `getActorCollisionRadius`, `separateCombatActors`):** 기본 반지름 `0.78 → 0.56`, 1패스 밀림량 최대 `0.08` 캡핑
- **연장전(Overtime) 구현 (`engine.ts` `beginOvertime`, `GameHud.tsx`):** 타이머 종료 시 양측 생존이면 15초 연장전 진입(공속 ×4, 주문력 ×2, CC/회복 66% 감소, 상단 `연장전` 배지)
- **96명 전원 `rawAbilityArchetype` 연결 (`types.ts`, `data.ts`, `engine.ts`):** `SET19_RAW`의 7종 아키타입(`AOE_BLAST` 23, `DASH_STRIKE` 11, `LINE_SKILLSHOT` 6, `ALLY_HEAL` 20, `SINGLE_NUKE` 20, `SUMMON` 11, `SELF_SHIELD_BUFF` 5) 보존 및 물리 대시/직선 관통 판정 적용
- **Set 19 96명 전원 고유 `castSpell` 분기 추가 (`engine.ts`):**
  - 5·7코스트 17명 전원 완료
  - 4코스트 17명 전원 완료
  - 3코스트 16명 전원 완료
  - 1·2코스트 31명 전원 완료 (기존 `세트`, `세라핀 3폼`, `트페`, `니달리`, `바론`, `소나`, `아리`, `아칼리 TD/K/DA`, `알리스타`, `야스오`, `징크스`, `진` 포함)
- **`내셔의 이빨` 설명 오타 수정 (`set19ItemsExtra.ts`, `set19Raw.ts`):** `"치명타 적중 시 ? 획득"` → `"치명타 적중 시 추가 마나 획득"`

### 3D 모델 / 애니메이션 (`src/game/castTimings.ts`, `src/game/sknLoader.ts`, `src/game/championModels.ts`, `src/game/arenaScene.ts`)
- **`castTimings.ts` (신규):** `modelviewer.lol` `tft.json`의 `clipRows` 기반으로 정확한 시전 클립과 `lockSeconds`/`hitDelaySeconds` 도출 (`abilities` 82개, `any-spell` 5개, `attack2` 9개, `default` 1개)
- **시전 락 동기화 (`engine.ts`, `arenaScene.ts`, `App.tsx`):** 시전 중 이동/평타 고정 및 시전 클립 재생 속도 맞춤(스턴 시 취소 및 마나 유지)
- **케인 폼 중복 메시 수정 (`sknLoader.ts`):** `tft19_kayn_heartsteel2` 로딩 시 `slayer`/`assassin`/`horn`/`helmet`/`glass`/`flipbook` 변신용 중복 메시 숨김
- **전리품 오브 비주얼 개편 (`arenaScene.ts` `syncLootOrbs`):** 반투명 크리스탈 쉘, 밝은 내부 코어, 바닥 발광 풀, 수직 빛 기둥(빔), 이중 회전 오라 링
- **3D 펭구 커스텀 (`penguCustomization.ts`, `PenguCustomizer.tsx`, `championModels.ts`, `arenaScene.ts`, `TitleLobby.tsx`, `App.tsx`):** 6종 스킨 테마, 1~3성 크기(감정표현 후 스케일 리셋 버그 수정), 5종 오라 링, 3종 머리 장식, `localStorage` 자동 저장

### UI/UX (`src/components/GameHud.tsx`, `src/components/ShopDock.tsx`, `src/components/Overlays.tsx`, `src/index.css`, `vite.config.ts`)
- **유닛 선택 카드 우측 도킹 & 헥스텍 개편:** 좌측 아이템 창 겹침 해결(`right: 112px`), chamfered `.tft-hex-panel`, 초상화 + 코스트 배지, 실시간 체력(+보호막)·마나 바, `판매 +XG (드래그 가능) [E]` 버튼 (`전장 배치 [W]` 버튼은 드래그 자유 배치를 위해 제거)
- **우측 8인 순위표:** 현재 상대 붉은 하이라이트 + 교차 검 아이콘, 2연속+ 연승/연패 배지
- **상점 도크:** `F`/`D` 단축키 키캡, 2성/3성 합성 대기 배지(`★★`/`★★★`)
- **아이템 창 & 기타:** 인라인 조합법을 아이콘 조합식(`재료1 + 재료2 → 완성템`)으로 변경, `자석 제거기` 선택 시 버튼 라벨 `"자석 제거기 사용"`으로 수정, 상단 타이머 `Clock` 아이콘, 시너지 목록 커스텀 골드 스크롤바, `Overlays.tsx` 단축키 안내, `vite.config.ts` `__dirname` → `import.meta.dirname`
- **로비 `Space`/`Enter` 오작동 수정 (`App.tsx`):** 버튼 위/다이얼로그 내 입력 시 매치 자동 시작 방지

## 3. 검증 기록 (실측 vs 미검증)
- **빌드:** `npm run lint && npm run build` → **exit 0** (`2062ms`)
- **단독 테스트 (모두 exit 0):**
  - `check_economy.ts`: 판매가 20케이스 + 연승/이자/XP/8레벨 확률 `fails=0`
  - `check_gameplay_rules.ts`: 아이템 조합 36/36, 장착/조합, 3기/9기 합성, 스테이지 피해, 헥스 거리 `fails=0`
  - `check_pengu.ts`: 펭구 프리셋/스케일/검증 `fails=0`
  - `audit_loot_odds.ts` (10,000회): `STAGE_1_3PLUS_SAME_COMP_RATE=0.00%`, `maxSameComp=1`
  - `audit_models.mjs`: 고유 `tft19_*` 97/97 `200 OK`, 디퓨즈 텍스처 누락 0, `NON_TFT19=0`
  - `audit_traits.ts` + `verify_traits_effect.ts`: 전투용 시너지 49종 구현 확인(`computeUnitStats` 즉시 스탯 20종 실측, `보이 밴드` 라칸 분신 포함)
  - `test_engine_overtime.mts`: 시전 락(0.90s/0.40s 지연) 및 연장전(AS `0.75→3.00`, 14.9s 후 `resolution`) 확인
- **브라우저 실플레이 검증 (`1558×1298`, 콘솔 에러 0 / HTTP 실패 0):**
  - 타이틀 로비, 펭구 커스텀 적용/전장 반영, 우측 도킹 유닛 카드, `2-1` 증강 리롤/선택, 아이템 장착/조합(`내셔의 이빨`), `자석 제거기`, `조이` 시전 락(`70/70` 정지 후 발동) 확인
- **미검증 항목:**
  - 마지막 배치(1·2코스트 31명 고유 `castSpell`) 및 케인 중복 메시 수정본의 브라우저 재캡처
  - 멀티플레이 WebSocket 방 동기화
  - 5~7스테이지 후반 밸런스 및 모바일 해상도 레이아웃
  - 개별 챔피언 96명 각각의 별도 전투 단위 시뮬레이션

## 4. 외부 도구 환경 (REA + Ghidra)
- **REA MCP (`rea@7.2.0`, 288개 도구, 스킬 v64):** `C:\Users\taegy\.gemini\config\mcp_config.json` 등록 완료 (`C:\Users\taegy\.config\rea\rea.json`)
- **Ghidra 12.2:** `C:\Tools\ghidra_12.2_PUBLIC` (`JAVA_HOME=C:\Program Files\Java\jdk-25.0.5.0.3`, `doctor` 전체 `healthy`)
- **로컬 TFT 바이너리 분석 결과:** `C:\Riot Games\Teamfight Tactics\Live\TFT\Binaries\Win64\TFTClient-Win64-Shipping.exe`는 `.text`/`.rdata`/`.data`/`.pdata` 엔트로피 `7.92~8.00`으로 암호화/패킹되어 있어 디스크 상의 정적 분석으로 UE5 UI 코드를 직접 추출할 수 없음.

## 5. 다음 권장 작업
1. 서버 재시작(`PORT=3099 node dist-server/server.mjs`) 후 브라우저에서 **케인 폼 렌더링** 및 **1·2코스트 고유 스킬 동작** 확인
2. 실제 Set 19 스킬 영상 클립(`.mp4`/`.webm`) 확보 시 특정 챔피언의 대시 궤적·다단히트 타이밍·3D VFX 정밀 보정
3. 멀티플레이 WebSocket 방 동기화 및 모바일 해상도 레이아웃 점검
