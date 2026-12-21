import { appendFile, mkdir, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

const HOST = '127.0.0.1';
const PORT = 3002;
const MAX_FILE_BYTES = 2 * 1024 ** 3;
const MAX_TOTAL_BYTES = 5 * 1024 ** 3;
const CHUNK_BYTES = 80 * 1024 ** 2;
const uploadDir = path.resolve('.video-uploads');
const accessToken = readFileSync(path.resolve('.video-upload-token'), 'utf8').trim();
const extensions = new Set(['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v']);
const sessions = new Map();
let uploadBusy = false;
await mkdir(uploadDir, { recursive: true });
if (!/^[a-f0-9]{40}$/.test(accessToken)) throw new Error('Invalid temporary access token');

const page = `<!doctype html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TFT 영상 업로드</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#101821;color:#e8edf2;font:16px system-ui,"Noto Sans KR",sans-serif;display:grid;place-items:center;padding:20px}
main{width:min(620px,100%);background:#182431;border:1px solid #536474;box-shadow:0 14px 48px #0008;padding:28px}
h1{font:600 24px Georgia,serif;color:#e0c37a;margin:0 0 8px}p{color:#afbac5;line-height:1.5}.drop{display:grid;place-items:center;min-height:170px;border:1px dashed #71889b;background:#111b25;text-align:center;padding:20px;margin:20px 0}
input{max-width:100%}button{background:linear-gradient(#80683a,#493a23);border:1px solid #d3b66d;color:#fff0ca;padding:12px 20px;font-weight:700;cursor:pointer}button:disabled{opacity:.55;cursor:wait}progress{width:100%;margin-top:18px;accent-color:#d1b36d}#status{min-height:28px;color:#e0c37a;overflow-wrap:anywhere}
</style>
<main><h1>TFT 영상 업로드</h1><p>레퍼런스 영상을 선택해 업로드하세요. MP4, MOV, WebM, MKV, AVI, M4V · 파일당 최대 2GB</p>
<form id="form"><label class="drop">영상 파일 선택<br><input id="file" type="file" accept="video/*,.mkv,.m4v" required></label><button id="submit">영상 업로드</button></form>
<progress id="progress" value="0" max="100" hidden></progress><p id="status" role="status"></p></main>
<script>
const form=document.querySelector('#form'),file=document.querySelector('#file'),button=document.querySelector('#submit'),progress=document.querySelector('#progress'),status=document.querySelector('#status');
form.addEventListener('submit',async e=>{e.preventDefault();const f=file.files[0];if(!f)return;if(f.size===0){status.textContent='빈 파일은 업로드할 수 없습니다.';return}if(f.size>2*1024**3){status.textContent='파일이 2GB 제한을 초과합니다.';return}button.disabled=true;progress.hidden=false;progress.value=0;status.textContent='업로드 중…';const id=crypto.randomUUID(),parts=Math.ceil(f.size/(80*1024*1024));try{for(let part=0;part<parts;part++){const start=part*80*1024*1024,end=Math.min(f.size,start+80*1024*1024);const response=await new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open('PUT','/${accessToken}/upload/chunk?id='+id+'&name='+encodeURIComponent(f.name)+'&part='+part+'&parts='+parts);x.upload.onprogress=e=>{if(e.lengthComputable)progress.value=((start+e.loaded)/f.size)*100};x.onload=()=>{try{resolve({status:x.status,data:JSON.parse(x.responseText)})}catch{reject(new Error('응답을 읽지 못했습니다.'))}};x.onerror=()=>reject(new Error('네트워크 오류'));x.send(f.slice(start,end))});if(response.status!==200&&response.status!==201)throw new Error(response.data.error||'업로드에 실패했습니다.');if(part===parts-1){status.textContent='업로드 완료: '+response.data.name;progress.value=100}}}catch(error){status.textContent=error.message||'업로드하지 못했습니다.'}finally{button.disabled=false}});
</script></html>`;

async function storedBytes() {
  const names = await readdir(uploadDir);
  let total = 0;
  for (const name of names) {
    if (name.startsWith('.') || name.endsWith('.part')) continue;
    try {
      const info = await stat(path.join(uploadDir, name));
      if (info.isFile()) total += info.size;
    } catch { /* skip files removed during the scan */ }
  }
  return total;
}

function reply(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(value));
}

const pagePath = `/${accessToken}`;
const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === pagePath) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(page);
    return;
  }
  if (req.method === 'GET' && req.url === '/health') {
    reply(res, 200, { ok: true });
    return;
  }
  if (req.method !== 'PUT' || !req.url?.startsWith(`${pagePath}/upload/chunk?`)) {
    res.writeHead(404).end('Not found');
    return;
  }

  const url = new URL(req.url, 'http://localhost');
  const original = url.searchParams.get('name') ?? '';
  const ext = path.extname(original).toLowerCase();
  const id = url.searchParams.get('id') ?? '';
  const part = Number(url.searchParams.get('part'));
  const parts = Number(url.searchParams.get('parts'));
  const declaredBytes = Number(req.headers['content-length'] ?? 0);
  if (!extensions.has(ext)) return reply(res, 415, { error: '지원하는 영상 형식이 아닙니다.' });
  if (!/^[a-f0-9-]{36}$/.test(id) || !Number.isInteger(part) || !Number.isInteger(parts) || parts < 1 || parts > 26 || part < 0 || part >= parts || !declaredBytes || declaredBytes > CHUNK_BYTES) {
    return reply(res, 413, { error: '파일 조각 크기나 형식이 올바르지 않습니다.' });
  }
  if (uploadBusy) return reply(res, 409, { error: '다른 영상 업로드가 진행 중입니다. 잠시 후 다시 시도하세요.' });

  let session = sessions.get(id);
  if (part === 0 && !session) {
    const activeBytes = [...sessions.values()].reduce((sum, active) => sum + active.bytes, 0);
    if (sessions.size >= 2 || await storedBytes() + activeBytes + declaredBytes > MAX_TOTAL_BYTES) return reply(res, 413, { error: '저장 공간 제한을 초과했습니다.' });
    session = { ext, parts, nextPart: 0, bytes: 0, tempPath: path.join(uploadDir, `${id}.part`), finalName: `${Date.now()}-${randomUUID()}${ext}` };
    sessions.set(id, session);
  }
  const activeBytes = [...sessions.values()].reduce((sum, active) => sum + active.bytes, 0);
  if (!session || session.ext !== ext || session.parts !== parts || session.nextPart !== part || session.bytes + declaredBytes > MAX_FILE_BYTES || await storedBytes() + activeBytes + declaredBytes > MAX_TOTAL_BYTES) {
    return reply(res, 400, { error: '영상 조각 순서나 용량이 올바르지 않습니다.' });
  }

  uploadBusy = true;
  const chunks = [];
  let received = 0;
  req.on('data', (chunk) => {
    received += chunk.length;
    if (received <= CHUNK_BYTES) chunks.push(chunk);
  });
  req.on('aborted', async () => {
    uploadBusy = false;
    sessions.delete(id);
    await unlink(session.tempPath).catch(() => {});
  });
  req.on('end', async () => {
    uploadBusy = false;
    if (received !== declaredBytes || received > CHUNK_BYTES) {
      sessions.delete(id);
      await unlink(session.tempPath).catch(() => {});
      return reply(res, 400, { error: '업로드 데이터가 완전하지 않습니다.' });
    }
    try {
      const buffer = Buffer.concat(chunks, received);
      if (part === 0) await writeFile(session.tempPath, buffer, { flag: 'wx' });
      else await appendFile(session.tempPath, buffer);
      session.bytes += received;
      session.nextPart++;
      if (session.nextPart < session.parts) return reply(res, 200, { ok: true });
      if (session.bytes > MAX_FILE_BYTES) throw new Error('file_limit');
      await rename(session.tempPath, path.join(uploadDir, session.finalName));
      sessions.delete(id);
      console.log(`Saved ${session.finalName} (${session.bytes} bytes)`);
      return reply(res, 201, { name: session.finalName });
    } catch {
      sessions.delete(id);
      await unlink(session.tempPath).catch(() => {});
      return reply(res, 500, { error: '파일을 저장하지 못했습니다.' });
    }
  });
});

server.listen(PORT, HOST, () => console.log(`Video upload listening on ${HOST}:${PORT}`));
