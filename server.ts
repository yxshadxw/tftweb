import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { MultiplayerRoomServer } from './src/server/multiplayer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const PROJECT_ROOT = IS_PROD ? path.resolve(__dirname, '..') : __dirname;
const DEPLOY_ZIP_PATH = path.join(PROJECT_ROOT, 'tft-3d-arena-server.zip');

// Strictly allowlisted official TFT/LoL image hosts and path prefixes
const ALLOWED_IMG_HOSTS = new Map<string, readonly string[]>([
  ['cdn.lolchess.gg', ['/upload/images/', '/images/tft/']],
  ['raw.communitydragon.org', ['/latest/']],
  ['ddragon.leagueoflegends.com', ['/cdn/']],
]);

const ALLOWED_CONTENT_TYPE_RE = /^image\/(png|jpeg|jpg|webp|svg\+xml|gif)(;|$)/i;
const MAX_URL_LENGTH = 500;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 2;
const FETCH_TIMEOUT_MS = 8000;
const MAX_CACHE_ENTRIES = 450;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface CachedImage {
  buf: Buffer;
  contentType: string;
  expiresAt: number;
}

const imageCache = new Map<string, CachedImage>();

function parseAllowedImageUrl(raw: string): URL | null {
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port !== '' && parsed.port !== '443') return null;

  const hostname = parsed.hostname.toLowerCase();
  const allowedPrefixes = ALLOWED_IMG_HOSTS.get(hostname);
  if (!allowedPrefixes) return null;

  const pathname = parsed.pathname;
  if (pathname.includes('..') || pathname.includes('\\')) return null;
  if (!allowedPrefixes.some((prefix) => pathname.startsWith(prefix))) return null;

  return parsed;
}

function getCached(key: string): CachedImage | null {
  const entry = imageCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    imageCache.delete(key);
    return null;
  }
  // Refresh LRU order
  imageCache.delete(key);
  imageCache.set(key, entry);
  return entry;
}

function setCached(key: string, buf: Buffer, contentType: string): void {
  if (buf.byteLength > 2 * 1024 * 1024) return;
  while (imageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imageCache.keys().next().value;
    if (!oldestKey) break;
    imageCache.delete(oldestKey);
  }
  imageCache.set(key, {
    buf,
    contentType,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

async function fetchAllowedImage(startUrl: URL): Promise<{ buf: Buffer; contentType: string }> {
  let current = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(current.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TFT3DArena/1.0)',
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error('upstream_redirect_rejected');
      }
      const nextRaw = new URL(location, current).toString();
      const nextAllowed = parseAllowedImageUrl(nextRaw);
      if (!nextAllowed) {
        throw new Error('upstream_redirect_blocked');
      }
      current = nextAllowed;
      continue;
    }

    if (!res.ok) {
      const err = new Error(`upstream_${res.status}`);
      (err as Error & { status?: number }).status = res.status === 404 ? 404 : 502;
      throw err;
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!ALLOWED_CONTENT_TYPE_RE.test(contentType)) {
      throw new Error('invalid_content_type');
    }

    const declaredLen = Number(res.headers.get('content-length') ?? 0);
    if (declaredLen > MAX_IMAGE_BYTES) {
      throw new Error('image_too_large');
    }

    const arrBuf = await res.arrayBuffer();
    if (arrBuf.byteLength > MAX_IMAGE_BYTES) {
      throw new Error('image_too_large');
    }

    return {
      buf: Buffer.from(arrBuf),
      contentType: contentType.split(';')[0].trim().toLowerCase(),
    };
  }

  throw new Error('upstream_redirect_limit');
}

// ---- Accounts (file-backed, salted scrypt passwords, bearer sessions) ----
interface StoredAccount {
  key: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: number;
  level: number;
  xp: number;
  games: number;
  top4s: number;
  wins: number;
  bestPlacement: number;
  guest?: boolean;
}

interface PublicAccount {
  name: string;
  createdAt: number;
  level: number;
  xp: number;
  games: number;
  top4s: number;
  wins: number;
  bestPlacement: number;
  guest?: boolean;
}

const ACCOUNT_DATA_DIR = path.join(PROJECT_ROOT, '.data');
const ACCOUNTS_FILE = path.join(ACCOUNT_DATA_DIR, 'accounts.json');
const accounts = new Map<string, StoredAccount>();
const sessions = new Map<string, string>();
const guestAccounts = new Map<string, StoredAccount>();

function loadAccounts(): void {
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as { accounts?: StoredAccount[] };
    for (const acc of parsed.accounts ?? []) {
      if (acc && typeof acc.key === 'string' && typeof acc.hash === 'string') accounts.set(acc.key, acc);
    }
  } catch {
    // First run: no account file yet.
  }
}

function saveAccounts(): void {
  try {
    fs.mkdirSync(ACCOUNT_DATA_DIR, { recursive: true, mode: 0o700 });
    const list = [...accounts.values()].map((a) => ({ ...a, guest: undefined }));
    const tmp = `${ACCOUNTS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ accounts: list }), { mode: 0o600 });
    fs.renameSync(tmp, ACCOUNTS_FILE);
  } catch (err) {
    console.error('Failed to persist accounts:', err);
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function publicAccount(acc: StoredAccount): PublicAccount {
  return {
    name: acc.name,
    createdAt: acc.createdAt,
    level: acc.level,
    xp: acc.xp,
    games: acc.games,
    top4s: acc.top4s,
    wins: acc.wins,
    bestPlacement: acc.bestPlacement,
    ...(acc.guest ? { guest: true } : {}),
  };
}

function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 14) return null;
  if (/[<>\\/\u0000-\u001f]/.test(name)) return null;
  return name;
}

function cleanPassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 4 || raw.length > 64) return null;
  return raw;
}

function newAccount(name: string, password: string | null): StoredAccount {
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    key: name.toLowerCase(),
    name,
    salt,
    hash: password === null ? '' : hashPassword(password, salt),
    createdAt: Date.now(),
    level: 1,
    xp: 0,
    games: 0,
    top4s: 0,
    wins: 0,
    bestPlacement: 0,
  };
}

function issueToken(accKey: string): string {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, accKey);
  return token;
}

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 16 ? token : null;
}

function resolveSession(req: Request): { token: string; account: StoredAccount } | null {
  const token = bearerToken(req);
  if (!token) return null;
  const guest = guestAccounts.get(token);
  if (guest) return { token, account: guest };
  const key = sessions.get(token);
  if (!key) return null;
  const account = accounts.get(key);
  return account ? { token, account } : null;
}

const PLACEMENT_XP = [0, 10, 8, 7, 6, 4, 3, 2, 1];

function recordResult(acc: StoredAccount, placement: number, top4: boolean, victory: boolean): void {
  const place = Math.max(1, Math.min(8, Math.round(placement)));
  acc.games += 1;
  if (top4 || place <= 4) acc.top4s += 1;
  if (victory || place === 1) acc.wins += 1;
  if (acc.bestPlacement === 0 || place < acc.bestPlacement) acc.bestPlacement = place;
  acc.xp += PLACEMENT_XP[place] ?? 1;
  acc.level = 1 + Math.floor(acc.xp / 60);
}

function sendImageResponse(res: Response, buf: Buffer, contentType: string): void {
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  if (contentType === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  }
  res.status(200).send(buf);
}

async function start(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  loadAccounts();

  const roomServer = new MultiplayerRoomServer();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const name = cleanName(req.body?.name);
    const password = cleanPassword(req.body?.password);
    if (!name) {
      res.status(400).json({ error: '소환사 이름은 2~14자로 입력하세요.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: '비밀번호는 4~64자로 입력하세요.' });
      return;
    }
    const key = name.toLowerCase();
    if (accounts.has(key)) {
      res.status(409).json({ error: '이미 사용 중인 소환사 이름입니다.' });
      return;
    }
    const account = newAccount(name, password);
    accounts.set(key, account);
    saveAccounts();
    const token = issueToken(key);
    res.status(201).json({ token, user: publicAccount(account) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const name = cleanName(req.body?.name);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!name || !password) {
      res.status(400).json({ error: '소환사 이름과 비밀번호를 입력하세요.' });
      return;
    }
    const account = accounts.get(name.toLowerCase());
    if (!account) {
      res.status(401).json({ error: '등록되지 않은 소환사 이름입니다.' });
      return;
    }
    const expected = Buffer.from(account.hash, 'hex');
    const actual = Buffer.from(hashPassword(password, account.salt), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      res.status(401).json({ error: '비밀번호가 올바르지 않습니다.' });
      return;
    }
    const token = issueToken(account.key);
    res.json({ token, user: publicAccount(account) });
  });

  app.post('/api/auth/guest', (req: Request, res: Response) => {
    const name = cleanName(req.body?.name) ?? '게스트';
    const account = newAccount(name, null);
    account.guest = true;
    const token = crypto.randomBytes(24).toString('hex');
    guestAccounts.set(token, account);
    res.status(201).json({ token, user: publicAccount(account) });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const session = resolveSession(req);
    if (!session) {
      res.status(401).json({ error: '로그인이 필요합니다.' });
      return;
    }
    res.json({ user: publicAccount(session.account) });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = bearerToken(req);
    if (token) {
      sessions.delete(token);
      guestAccounts.delete(token);
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/result', (req: Request, res: Response) => {
    const session = resolveSession(req);
    if (!session) {
      res.status(401).json({ error: '로그인이 필요합니다.' });
      return;
    }
    const placement = Number(req.body?.placement);
    if (!Number.isFinite(placement) || placement < 1 || placement > 8) {
      res.status(400).json({ error: '순위 값이 올바르지 않습니다.' });
      return;
    }
    recordResult(session.account, placement, Boolean(req.body?.top4), Boolean(req.body?.victory));
    if (!session.account.guest) saveAccounts();
    res.json({ user: publicAccount(session.account) });
  });

  app.get('/api/rooms', (_req: Request, res: Response) => {
    res.json({ rooms: roomServer.listPublicRooms() });
  });

  app.get('/api/live', (_req: Request, res: Response) => {
    res.json({ live: roomServer.getLiveStatus() });
  });

  app.get('/api/download/tft-3d-arena-server.zip', (_req: Request, res: Response) => {
    if (!fs.existsSync(DEPLOY_ZIP_PATH)) {
      res.status(404).json({ error: 'Archive not found' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'application/zip');
    res.download(DEPLOY_ZIP_PATH, 'tft-3d-arena-server.zip');
  });

  app.get('/api/img', async (req: Request, res: Response) => {
    const rawUrl = req.query.url;
    if (typeof rawUrl !== 'string') {
      res.status(400).json({ error: 'Missing url parameter' });
      return;
    }

    const allowedUrl = parseAllowedImageUrl(rawUrl);
    if (!allowedUrl) {
      res.status(403).json({ error: 'URL not permitted' });
      return;
    }

    const cacheKey = allowedUrl.toString();
    const cached = getCached(cacheKey);
    if (cached) {
      sendImageResponse(res, cached.buf, cached.contentType);
      return;
    }

    try {
      const { buf, contentType } = await fetchAllowedImage(allowedUrl);
      setCached(cacheKey, buf, contentType);
      sendImageResponse(res, buf, contentType);
    } catch (err) {
      const status = (err as Error & { status?: number }).status ?? 502;
      res.status(status).json({ error: 'Image unavailable' });
    }
  });

  // Strictly allowlisted proxy for modelviewer.lol TFT Set 19 assets (no CORS headers upstream).
  const MV_ID_RE = /^tft19_[a-z0-9_]+$/;
  const MV_FILE_RE = /^(model\.json|model\.glb|tft\.json|textures\/[a-zA-Z0-9._-]+\.tex|clips\/\d+\.clip)$/;
  const MV_MAX_BYTES = 16 * 1024 * 1024;
  // Model files never change under the same name, so they are kept on disk, across restarts.
  const MV_CACHE_DIR = path.join(ACCOUNT_DATA_DIR, 'mv-cache');
  const mvPending = new Map<string, Promise<{ status: number; buf?: Buffer }>>();

  const loadMvAsset = async (id: string, relPath: string): Promise<{ status: number; buf?: Buffer }> => {
    const file = path.join(MV_CACHE_DIR, id, relPath.replace('/', '_'));
    const onDisk = await fs.promises.readFile(file).catch(() => null);
    if (onDisk) return { status: 200, buf: onDisk };
    const up = await fetch(`https://assets.modelviewer.lol/tft/set19/models/${id}/${relPath}`, {
      method: 'GET',
      signal: AbortSignal.timeout(15000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TFT3DArena/1.0)',
      },
    });
    if (!up.ok) return { status: up.status === 404 ? 404 : 502 };
    if (Number(up.headers.get('content-length') ?? 0) > MV_MAX_BYTES) return { status: 413 };
    const buf = Buffer.from(await up.arrayBuffer());
    if (buf.byteLength > MV_MAX_BYTES) return { status: 413 };
    try {
      // Written aside first: a half-written file must never be served.
      const part = `${file}.${crypto.randomBytes(4).toString('hex')}.part`;
      await fs.promises.mkdir(path.dirname(file), { recursive: true });
      await fs.promises.writeFile(part, buf);
      await fs.promises.rename(part, file);
    } catch {
      // Without a writable disk it still works, only slower.
    }
    return { status: 200, buf };
  };

  app.get(/^\/api\/mv\/([^/]+)\/(.+)$/, async (req: Request, res: Response) => {
    const id = req.params[0] ?? '';
    const relPath = req.params[1] ?? '';
    if (!MV_ID_RE.test(id) || !MV_FILE_RE.test(relPath) || relPath.includes('..') || relPath.includes('\\')) {
      res.status(403).json({ error: 'Asset path not permitted' });
      return;
    }

    const cacheKey = `${id}/${relPath}`;
    try {
      let pending = mvPending.get(cacheKey);
      if (!pending) {
        pending = loadMvAsset(id, relPath).finally(() => mvPending.delete(cacheKey));
        mvPending.set(cacheKey, pending);
      }
      const { status, buf } = await pending;
      if (!buf) {
        res.status(status).json({ error: status === 413 ? 'Model asset too large' : 'Model asset unavailable' });
        return;
      }
      res.setHeader(
        'Content-Type',
        relPath.endsWith('.json')
          ? 'application/json; charset=utf-8'
          : relPath.endsWith('.glb')
            ? 'model/gltf-binary'
            : 'application/octet-stream',
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.status(200).send(buf);
    } catch {
      res.status(502).json({ error: 'Model upstream failed' });
    }
  });

  if (IS_PROD) {
    const distDir = path.join(PROJECT_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  roomServer.attach(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
