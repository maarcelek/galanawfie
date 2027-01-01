/* Serwer gry: podaje pliki z public/ i trzyma pokoje dla dwóch osób.
   Sam mecz leci wprost między graczami; przez serwer idzie tylko wtedy, gdy ich sieci nie pozwalają się połączyć. */
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary' };

/* Pliki czytamy raz na starcie i podajemy tylko te z listy. Gra leży albo w public/, albo luzem obok serwera (łatwiej wrzucić na GitHub). */
const files = new Map(), MODS = ['ai', 'anim', 'cloth', 'core', 'keeper', 'kid', 'menu', 'meshy', 'net', 'online', 'perf', 'sync', 'tricks', 'world'];
const find = (...names) => { const f = names.map(n => path.join(__dirname, n)).find(n => fs.existsSync(n)); if (!f) { console.error('Brakuje pliku: ' + path.basename(names[0])); process.exit(1); } return f; };
function add(url, file) {
  let body = fs.readFileSync(file);
  if (url === '/index.html') body = Buffer.from(body.toString().replace('</title>', '</title>\n<script>window.WF_NET=1</script>'));
  files.set(url, { body, gz: zlib.gzipSync(body), type: TYPES[path.extname(url)], tag: '"' + crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16) + '"' });
}
add('/index.html', find('index.html', 'public/index.html'));
/* modele postaci: gdy pliku nie ma, gra sama lepi postać */
for (const m of ['kuba']) { const f = [`${m}.glb`, `models/${m}.glb`, `public/models/${m}.glb`].map(n => path.join(__dirname, n)).find(n => fs.existsSync(n)); if (f) add(`/models/${m}.glb`, f); else console.warn('Brakuje modelu: ' + m + '.glb'); }
for (const m of MODS) add(`/js/${m}.js`, find(`${m}.js`, `js/${m}.js`, `public/js/${m}.js`));

const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (p === '/health') { res.end('ok'); return; }
  const f = files.get(p === '/' ? '/index.html' : p);
  if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404); res.end('Nie ma takiej strony'); return; }
  const h = { 'Content-Type': f.type, 'Cache-Control': 'no-cache', ETag: f.tag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, h); res.end(); return; }
  const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gz) h['Content-Encoding'] = 'gzip';
  res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : gz ? f.gz : f.body);
});

/* ---- pokoje ---- */
const rooms = new Map(), LETTERS = 'ABCDEFGHJKLMNPRSTUWXYZ', KEEP = 120000, MAX_ROOMS = 500;
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; };
const say = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const other = ws => ws.room && ws.room.s[1 - ws.seat];

function sit(ws, room, seat) { room.s[seat] = { ws, key: crypto.randomBytes(12).toString('hex'), off: null }; ws.room = room; ws.seat = seat; say(ws, { t: 'room', c: room.code, k: room.s[seat].key, i: seat }); }
/* ktoś wychodzi na dobre: gospodarz zamyka pokój, gość zwalnia miejsce */
function leave(room, seat) {
  const me = room.s[seat], he = room.s[1 - seat]; if (!me) return;
  clearTimeout(me.off); if (me.ws) me.ws.room = null; room.s[seat] = null;
  if (he) say(he.ws, { t: 'left' });
  if (seat === 0 || !he) { if (he) { clearTimeout(he.off); if (he.ws) he.ws.room = null; } rooms.delete(room.code); }
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024, perMessageDeflate: false });
wss.on('connection', ws => {
  ws.on('error', () => {}); ws.alive = true; ws.on('pong', () => ws.alive = true); ws.tries = 0; ws.n = 0;
  ws.on('message', (data, bin) => {
    if (++ws.n > 400) return; // licznik zerowany co sekundę
    const he = other(ws);
    if (bin) { if (he && he.ws && he.ws.readyState === 1 && he.ws.bufferedAmount < 3000) he.ws.send(data, { binary: true }); return; }
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'sig' || m.t === 'r') { if (he) say(he.ws, { t: m.t, d: m.d }); return; }
    if (m.t === 'bye') { if (ws.room) leave(ws.room, ws.seat); return; }
    if (m.t === 're') {
      const room = rooms.get(String(m.c)), i = room ? room.s.findIndex(x => x && x.key === m.k) : -1;
      if (i < 0) { say(ws, { t: 'gone' }); return; }
      const me = room.s[i]; clearTimeout(me.off); me.off = null; if (me.ws && me.ws !== ws) { me.ws.room = null; me.ws.close(); }
      me.ws = ws; ws.room = room; ws.seat = i; say(ws, { t: 're' }); return;
    }
    if (ws.room) return;
    if (m.t === 'new') {
      if (rooms.size >= MAX_ROOMS) { say(ws, { t: 'err', m: 'Serwer jest pełny, spróbuj za chwilę.' }); return; }
      const room = { code: newCode(), s: [null, null] }; rooms.set(room.code, room); sit(ws, room, 0); return;
    }
    if (m.t === 'join') {
      if (++ws.tries > 20) { ws.close(); return; }
      const room = rooms.get(String(m.c || '').toUpperCase());
      if (!room || !room.s[0]) { say(ws, { t: 'err', m: 'Nie ma takiego pokoju. Sprawdź kod.' }); return; }
      if (room.s[1]) { say(ws, { t: 'err', m: 'W tym pokoju grają już dwie osoby.' }); return; }
      sit(ws, room, 1); say(room.s[0].ws, { t: 'peer' }); say(ws, { t: 'peer' });
    }
  });
  /* zerwane łącze: miejsce czeka, bo mecz może dalej lecieć połączeniem bezpośrednim */
  ws.on('close', () => { const room = ws.room; if (!room) return; const me = room.s[ws.seat]; if (!me || me.ws !== ws) return; me.ws = null; me.off = setTimeout(() => leave(room, ws.seat), KEEP); });
});
setInterval(() => { for (const ws of wss.clients) ws.n = 0; }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 30000).unref();

server.listen(PORT, () => console.log('Gała na WF-ie: http://localhost:' + PORT));
