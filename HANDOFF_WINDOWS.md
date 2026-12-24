# tftweb (`tft.yxshadxw.dev`) Windows 인수인계서

## 1. 현재 프로젝트 및 배포 상태

- **메인 프로젝트**: `/home/ubuntu/orca/projects/tftweb`
- **모델 프록시 워크스페이스**: `/home/ubuntu/orca/workspaces/tftweb/hammerhead`
  - 모델 캐시 저장 경로: `packages/server/data/models/<safeKey>/`
  - 모델 프록시 코드: `packages/server/src/data/ModelAssetProxy.ts`
- **Git 상태 (메인 프로젝트)**:
  - 브랜치: `master` / HEAD: `2adcfe2` (`feat: center a square TFT viewport on portrait screens`)
  - **미커밋 작업물 다수 존재** (`src/game/*`, `src/components/*`, `src/index.css`, `server.ts`, `dist/`, `dist-server/server.mjs` 등). Windows로 옮기기 전에 반드시 커밋하거나 작업 트리 통째로 복사하세요.
- **라이브 서버 상태**:
  - 프로세스: `node dist-server/server.mjs` (PID `3215589`, `.deploy/server.pid`, 로그 `.deploy/server.log`)
  - 포트: `3000` (외부 연결: `cloudflared` → `https://tft.yxshadxw.dev`)
  - 현재 서빙 번들: `/assets/index-BZkw49sk.js`, `/assets/index-CIY41p7H.css`
  - 헬스체크: `http://127.0.0.1:3000/api/health`, `https://tft.yxshadxw.dev/api/health` → `{"ok":true}`

---

## 2. 지금까지 완료된 주요 작업

### 게임플레이 / 시스템
- 시작 시 **자석 제거기 5개** 지급 (`engine.ts`: `grantStartingRemovers()`)
- 아이템 대기칸 상한 **15칸** 확장 (`maxItemBench = 15`) 및 좌측 UI 소모품 **스택 표시(`×N`)**
- PvE 구슬 드롭 테이블에서 랜덤 재조합기/제거기 제거 (`rules.ts`: `generatePveLootPlan()`)
- `7-7` 이후 생존자 존재 시 **서든 데스(스테이지 7 PvP 반복)** 로 이어지도록 조기 종료 버그 수정
- **4성 합성** 배너/효과음(`engine.ts`) 및 **이중 프리즘-골드 왕관 헤일로**(`championModels.ts`) 추가
- **공동선택(회전초밥)** 진입 시 유닛 숨김 + 카메라 중앙 정렬, 복귀 시 `visible = true` 복구
- **아이템 적용 대상 3D 모델 발광** (`ChampionRig.setTint()`): 장착 가능 아군 금색 맥동, 호버 대상 시안-골드 강한 발광
- **Set 19 해금 퀘스트 6종**:
  - `DA_Seraphine19_Indie`: 2-4 공동선택 전 상점 새로고침 4회 → 상점 맨 오른쪽 슬롯 등장
  - `DA_Wukong19`: Lv.7+ · 자야 출전 중 아군 총 피해량 25,000
  - `DA_Rakan19`: Lv.8+ · 연승 4회 또는 연패 3회
  - `DA_Smeech19`: Lv.9+ · 활성 시너지 9개 이상
  - `DA_Sona19`: Lv.10+ · 콜라보 영감 20회
  - `DA_BaronNashor19`: 말자하 악기 5개 + 피해량 60,000 (기존 유지)
- **상점 확률 (`SHOP_ODDS`)**: Set 19 Lv.1~10 공식 확률과 100% 일치 확인
- **50개 Set 19 특성 전수 점검 및 수정** (`types.ts`, `data.ts`, `rules.ts`, `engine.ts`, `GameHud.tsx`):
  - 빈 설명 0건, 임시 fallback(`명 활성화`) 0건, 원문 줄바꿈/문단 보존, `True Damage` 구간 설명 수동 보강
  - `K/DA` 별 레벨 합 공식 수정 (`1★=1, 2★=2, 3★=3, 4★=4`)
  - 라이엇 원본 `style` 기준 등급 배지 색상 매핑(`breakpointStyles`)
  - `재즈` 미활성 특성 오집계 버그 수정 (`tier > 0`)
  - 누락 능력치/전투 특성 추가: `일류 비트`, `매니저`, `EDM`, `바람잡이`, `음반계 거물`(문도 박사), `콜라보`(3/5), `보이 밴드`(라칸 분신 2체), `R&B`(2: 멜/렐 영혼 연결)

### 비주얼 / 3D 아레나 / UI
- 핸드페인팅 협곡/초원 텍스처 (`src/game/textures.ts`): 이끼 낀 사암 블록, 투명 금빛-아이보리 헥스 외곽선, 황토빛 불규칙 전투 공터, 화로 불꽃 스프라이트(`fireGlow`)
- 3D 아레나 (`src/game/arenaScene.ts`): 자연광 조명, 사암 옹벽/대기석 9칸(상점 독 위에 전체 표시), 외곽 소나무 숲·바위, 벽 밖 우상단 청록색 연못, 실시간 골드 이자 구슬 5개, 2겹 가산혼합 횃불 + 일렁이는 `PointLight`
- `.skn` 실제 바운드(`topY`) 기반 **머리 위 HP바 높이 보정** (`sknLoader.ts`, `championModels.ts`), 성급 금속 배지, 세그먼트 눈금 체력바
- 중앙 정렬 금테 상점 독(`ShopDock.tsx`), 사다리꼴 상단 스테이지 바, 플로팅 육각 시너지 레일, 원형 HP 링 리더보드, `trait-info-popup` / `recipe-book` `document.body` 포털 처리

---

## 3. 실제 애니메이션(`.skl` / `.anm`)이 없는 이유 & 구조

현재 모델 로딩 파이프라인:
```text
sknLoader.ts
  → GET https://tft.yxshadxw.dev/api/model/resolve?key=<key>
  → 응답: { sknUrl, textureUrl, textures[], skinTag }
  → GET https://tft.yxshadxw.dev/api/model/file/<key>/<file>
```

- **CommunityDragon (`raw.communitydragon.org`) 확인 결과**:
  - 제공됨: `.skn`(정적 메쉬), `.png`(텍스처), `.obj`, `data/characters/.../skin0.bin.json`
  - **미제공(404)**: `.skl`(골격), `.anm`(애니메이션 클립) — 예: `neeko_base.skl`, `tft10_ahri.skl`, `neeko_idle1.anm` 모두 HTTP 404
- 따라서 현재 `sknLoader.ts`는 정적 메쉬만 불러오고, `arenaScene.ts`가 절차적 포즈/커브(대기 호흡·보행 바운스·공격 스냅·스킬 시전 모션)로 애니메이션을 대신합니다.

---

## 4. Windows에서 실제 골격 애니메이션(`.glb`) 연동하기

본인이 적법하게 보유한 에셋을 변환해 연동할 때의 표준 파이프라인입니다.

### A. `.glb` 변환 (Windows)
1. 오픈소스 변환기 **`lol2gltf`** (GitHub: Crauzer/lol2gltf) 준비
2. 본인이 보유한 챔피언의 `.skn` + `.skl` + `.anm` 폴더 + 텍스처(`.png`)를 입력해 **`.glb`(또는 `.gltf`)** 로 변환
3. 애니메이션 클립 이름은 아래 키워드가 포함되도록 유지하는 것을 권장:
   - 대기: `Idle`
   - 이동: `Run` / `Walk`
   - 기본 공격: `Attack`
   - 스킬 시전: `Spell` / `Cast`
   - 사망: `Death`

### B. 서버 저장 경로 및 API 규격 확장
모델 프록시 저장 폴더:
```text
hammerhead/packages/server/data/models/<safeKey>/
  ├── meta.json
  ├── <champ>.glb         ← 신규 추가
  ├── <champ>.skn         ← 기존 fallback 유지
  └── <champ>_tx_cm.png
```

`meta.json` 및 `/api/model/resolve` 응답에 선택 필드 `glbUrl` 추가 권장:
```json
{
  "glbUrl": "/api/model/file/neeko/neeko.glb",
  "sknUrl": "/api/model/file/neeko/neeko_base.skn",
  "textureUrl": "/api/model/file/neeko/neeko_base_tx_cm.png",
  "textures": ["/api/model/file/neeko/neeko_base_tx_cm.png"],
  "skinTag": "neeko/base"
}
```
> `ModelAssetProxy.ts`의 `/api/model/file/:key/:filename`에서 `.glb` 확장자 허용 및 `Content-Type: model/gltf-binary` 헤더만 추가하면 바로 서빙됩니다.

### C. 클라이언트 연동 포인트 (`tftweb`)
1. **`src/game/sknLoader.ts`**:
   - `three/addons/loaders/GLTFLoader.js` import
   - `resolved.glbUrl`이 있으면 `GLTFLoader`로 로드해 `{ group, materials, topY, animations: gltf.animations }` 반환
   - 없으면 기존 `.skn` 로더로 자동 fallback (점진적 적용 가능)
2. **`src/game/championModels.ts`**:
   - `ChampionRig`에 `mixer?: THREE.AnimationMixer` 및 `actions?: Partial<Record<'idle'|'run'|'attack'|'cast'|'death', THREE.AnimationAction>>` 추가
   - `setFlash()` / `setTint()`가 `SkinnedMesh`의 `MeshStandardMaterial`에도 동일하게 동작하는지 확인 (보통 그대로 동작)
3. **`src/game/arenaScene.ts`**:
   - `animateScene(dt)` 루프에서 `if (u.rig.mixer) u.rig.mixer.update(dt)` 호출
   - 상태 전환 시 `crossFadeTo(..., 0.15, true)`로 `idle` ↔ `run` ↔ `attack` ↔ `cast` ↔ `death` 전환
   - `hasRealAnimation` 플래그가 true인 유닛은 절차적 몸체 기울기/바운스 대신 클립 애니메이션만 재생

---

## 5. Windows 로컬 실행 / 빌드 명령

```powershell
# 1. 의존성 설치
npm install

# 2. 개발 서버 실행 (포트 3000)
npm run dev

# 3. 타입체크 + 프로덕션 빌드
npm run lint
npm run build

# 4. 프로덕션 서버 실행
node dist-server/server.mjs
```

### 주의사항
- Windows PowerShell에서는 `cp`/`rm` 대신 `Copy-Item`/`Remove-Item` 사용
- `vite.config.ts:22`에 `__dirname` 경고(향후 Vite 버전 호환)는 현재 빌드에 영향 없음
- `npm run lint` (`tsc --noEmit`)는 항상 0 에러 유지

---

## 6. 다음 작업 체크리스트

- [ ] 현재 `/home/ubuntu/orca/projects/tftweb`의 미커밋 변경사항 커밋 또는 백업 후 Windows로 이동
- [ ] `ModelAssetProxy.ts`에 `.glb` 서빙 (`model/gltf-binary`) 및 `meta.json` `glbUrl` 필드 추가
- [ ] `sknLoader.ts` → `GLTFLoader` 지원 추가 (`.skn` fallback 유지)
- [ ] `championModels.ts` / `arenaScene.ts` → `THREE.AnimationMixer` + 상태별 클립 블렌딩 연동
- [ ] Set 19 나머지 잠금 챔피언 26종 해금 조건 및 `일류 비트` 믹서 UI 추가(선택)
- [ ] 전투 중 스킬 VFX·공동선택 화면 Playwright 스크린샷 검증
