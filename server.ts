import 'dotenv/config';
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

  const roomServer = new MultiplayerRoomServer();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/rooms', (_req: Request, res: Response) => {
    res.json({ rooms: roomServer.listPublicRooms() });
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
