# TFT 3D Arena 서버 배포 가이드

## 1. 요구 사항
- **Node.js 20 이상** (권장: 20 LTS 또는 22 LTS)
- 외부 네트워크 접속 허용 (공식 LoL/TFT 이미지 중계 및 3D `.skn` 모델 로딩용)

## 2. 빠른 실행 (압축 해제 후)
```bash
unzip tft-3d-arena-server.zip -d tft-3d-arena
cd tft-3d-arena

# 패키지 설치
npm install

# 프로덕션 빌드 (프론트엔드 dist/ + 서버 dist-server/server.mjs)
npm run build

# 프로덕션 서버 실행 (기본 포트 3000)
NODE_ENV=production PORT=3000 npm start
```
> 이미 `dist/` 및 `dist-server/server.mjs` 빌드 결과물이 포함되어 있어, `npm install` 후 바로 `NODE_ENV=production PORT=3000 npm start`로 실행해도 됩니다.

## 3. 환경 변수
필요 시 환경 변수를 지정합니다 (별도 API 키 없이 기본 기능 전체 동작):
- `PORT`: 서버 포트 (기본값 `3000`)
- `NODE_ENV`: 프로덕션 실행 시 `production`

## 4. 백그라운드 상시 실행 (PM2 예시)
```bash
npm install -g pm2
NODE_ENV=production PORT=3000 pm2 start dist-server/server.mjs --name tft-3d-arena
pm2 save
```

## 5. Nginx 리버스 프록시 설정 예시 (멀티플레이 WebSocket `/ws` 포함)
도메인 + HTTPS로 운영할 때는 `/ws` WebSocket 업그레이드 헤더를 반드시 전달해야 합니다.

```nginx
server {
    listen 80;
    server_name your-domain.example;

    location /ws {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 6. 주요 서버 엔드포인트
- `GET /api/health` : 서버 상태 확인 (`{ "ok": true }`)
- `GET /api/rooms` : 공개 멀티플레이 대기방 목록
- `GET /api/img?url=...` : 공식 Riot / LoL 이미지 중계 (허용 도메인 HTTPS 전용, 24시간 캐시)
- `WS /ws` : 실시간 멀티플레이 방 생성/입장/채팅/게임 상태 동기화
