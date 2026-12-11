const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
app.set('trust proxy', 1);
const INDEX = String.raw`__INDEX__`;
const TERMS = String.raw`__TERMS__`;
app.get('/', (_q, r) => r.type('html').send(INDEX));
app.get('/terms.html', (_q, r) => r.type('html').send(TERMS));
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 2e4 });

const rnd = (n) => Math.random().toString(36).slice(2, 2 + n).toUpperCase();
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const GROUPS = ['adult', 'minor'];
const MEMBERS = ['마틴', '건호', '성현', '제임스', '주훈', '올팬'];
const GRACE = 45e3;                 // 연결이 끊겨도 대화를 유지하는 시간
const POST_TTL = 3 * 3600e3;
const MAX_CONN_PER_IP = 4;

const S = new Map();      // token -> 세션 { token, sid, group, fav, favMode, state, partner, req, timer }
const bySid = new Map();  // socket.id -> token
let queue = [];           // 대기 중인 token
let posts = [];           // 게시판 글 { id, token, group, fav, text, t }
const blocks = new Map(), bans = new Map(), strikes = new Map(), reporters = new Map(), ipConns = new Map(), postT = new Map();

// ===== 안전장치 =====
const BANNED_WORDS = ['시발','씨발','ㅅㅂ','병신','ㅂㅅ','좆','지랄','개새끼','섹스','야동','성관계','조건만남','원나잇','몸캠','번개만남','노출사진','나체','fuck','shit','bitch','nude','sexchat'];
const CONTACT_RE = /(01[016789][\s.\-]?\d{3,4}[\s.\-]?\d{4})|(https?:\/\/|www\.|\.com|\.kr)|(카톡|카카오|오픈채팅|인스타|텔레그램|텔레|디엠|dm|라인id|디코|디스코드|snap|스냅|kakao|insta|telegram|whatsapp|discord)/i;
const norm = (t) => t.toLowerCase().replace(/[\s.,!?~\-_*^]+/g, '');
function inspect(text) {
  const n = norm(text);
  if (BANNED_WORDS.some((w) => n.includes(w))) return 'filter_bad';
  if (CONTACT_RE.test(text) || CONTACT_RE.test(n)) return 'filter_contact';
  return null;
}
const banned = (...keys) => keys.some((k) => (bans.get(k) || 0) > Date.now());
const ban = (keys, ms) => keys.forEach((k) => bans.set(k, Date.now() + ms));
const blocked = (a, b) => blocks.get(a.token)?.has(b.token) || blocks.get(b.token)?.has(a.token);

// 연령대는 반드시 같은 그룹끼리만 연결됩니다 (성인↔성인, 미성년↔미성년).
function compatible(a, b) {
  if (a.group !== b.group || blocked(a, b)) return false;
  const sameFav = a.fav === b.fav || a.fav === '올팬' || b.fav === '올팬';
  if ((a.favMode === 'same' || b.favMode === 'same') && !sameFav) return false;
  return true;
}

const send = (tok, ev, d) => { const s = S.get(tok); if (s?.sid) io.to(s.sid).emit(ev, d); };
const leaveQueue = (tok) => { queue = queue.filter((t) => t !== tok); };

function link(a, b) {
  leaveQueue(a.token); leaveQueue(b.token);
  a.state = b.state = 'chat'; a.partner = b.token; b.partner = a.token; a.req = b.req = null;
  send(a.token, 'matched', { fav: b.fav });
  send(b.token, 'matched', { fav: a.fav });
}
function unlink(tok, reason) {
  const a = S.get(tok);
  if (!a || a.state !== 'chat') return;
  const b = S.get(a.partner);
  a.state = 'idle'; a.partner = null;
  if (b) { b.state = 'idle'; b.partner = null; send(b.token, 'ended', { reason }); }
}
function tryMatch(a) {
  const pool = queue.map((t) => S.get(t)).filter((o) => o && o.sid && o !== a);
  const hit = pool.find((o) => compatible(a, o) && o.fav === a.fav) || pool.find((o) => compatible(a, o));
  if (hit) link(a, hit);
  else { if (!queue.includes(a.token)) queue.push(a.token); a.state = 'wait'; send(a.token, 'waiting'); }
}

io.on('connection', (socket) => {
  const sid = socket.id;
  const ip = (socket.handshake.headers['x-forwarded-for'] || '').split(',')[0].trim() || socket.handshake.address;
  socket.data.ip = ip;
  if (banned('ip:' + ip) || (ipConns.get(ip) || 0) >= MAX_CONN_PER_IP) {
    socket.emit('notice', { k: 'busy' });
    return socket.disconnect(true);
  }
  ipConns.set(ip, (ipConns.get(ip) || 0) + 1);
  const rate = { n: 0, t: Date.now() };
  socket.use((_p, next) => { // 초당 20개 초과 이벤트 차단
    const now = Date.now();
    if (now - rate.t > 1000) { rate.n = 0; rate.t = now; }
    return ++rate.n > 20 ? next(new Error('rate')) : next();
  });
  socket.on('error', () => {});
  const me = () => S.get(bySid.get(sid));
  const limit = (s, key, ms) => { const n = Date.now(); if (n - (s[key] || 0) < ms) return false; s[key] = n; return true; };
  const note = (k, n) => socket.emit('notice', { k, n });

  // 접속/재접속: 같은 token이면 기존 대화·대기 상태를 이어받는다
  socket.on('hello', (p) => {
    const token = clean(p?.token, 40);
    const group = GROUPS.includes(p?.group) ? p.group : null;
    if (token.length < 8) return;
    let s = S.get(token);
    if (!s) { if (!group) return; s = { token, state: 'idle', partner: null, req: null }; S.set(token, s); }
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    if (s.sid && s.sid !== sid) {
      const old = io.sockets.sockets.get(s.sid);
      bySid.delete(s.sid);
      if (old) { old.emit('notice', { k: 'other_tab' }); old.disconnect(true); }
    }
    s.sid = sid; bySid.set(sid, token);
    if (s.state !== 'chat' && group) {
      s.group = group;
      s.fav = MEMBERS.includes(p.fav) ? p.fav : MEMBERS[0];
      s.favMode = p.favMode === 'same' ? 'same' : 'any';
    }
    socket.emit('hello:ok', { state: s.state });
    if (s.state === 'chat') {
      socket.emit('matched', { fav: S.get(s.partner)?.fav, resumed: true });
      send(s.partner, 'peer', { online: true });
    } else if (s.state === 'wait') socket.emit('waiting');
  });

  socket.on('find', () => {
    const s = me();
    if (!s || !s.group) return;
    if (banned('tk:' + s.token, 'ip:' + ip)) return note('banned');
    if (s.state === 'chat') unlink(s.token, 'left');
    leaveQueue(s.token);
    tryMatch(s);
  });
  socket.on('cancel', () => { const s = me(); if (!s) return; leaveQueue(s.token); if (s.state === 'wait') s.state = 'idle'; });
  socket.on('leave', () => { const s = me(); if (s) unlink(s.token, 'left'); });
  socket.on('typing', () => { const s = me(); if (s?.state === 'chat') send(s.partner, 'typing'); });

  socket.on('msg', (t) => {
    const s = me();
    if (!s || s.state !== 'chat' || !limit(s, 'lastMsg', 250)) return;
    const text = clean(t, 500);
    if (!text) return;
    const why = inspect(text);
    if (why) {
      const n = (strikes.get(s.token) || 0) + 1; strikes.set(s.token, n);
      note(why, n);
      if (n >= 3) { strikes.delete(s.token); ban(['tk:' + s.token], 10 * 60e3); unlink(s.token, 'left'); note('strikes3'); }
      return;
    }
    send(s.partner, 'msg', { text });
  });

  socket.on('report', () => {
    const s = me();
    if (!s || s.state !== 'chat') return;
    const o = S.get(s.partner);
    if (o) {
      (blocks.get(s.token) || blocks.set(s.token, new Set()).get(s.token)).add(o.token);
      console.log('[report]', new Date().toISOString()); // 대화 내용은 저장하지 않음
      const set = reporters.get(o.token) || reporters.set(o.token, new Set()).get(o.token);
      set.add(s.token);
      if (set.size >= 3) { // 서로 다른 3명에게 신고되면 24시간 제한
        const oIp = o.sid && io.sockets.sockets.get(o.sid)?.data.ip;
        ban(['tk:' + o.token, oIp ? 'ip:' + oIp : 'ip:-'], 24 * 3600e3);
        reporters.delete(o.token);
        send(o.token, 'notice', { k: 'reported_you' });
      }
    }
    unlink(s.token, 'reported');
  });

  // ===== 게시판: 같은 연령대끼리만 보이고, 작성자만 삭제할 수 있음 =====
  const listFor = (group, token) => posts
    .filter((x) => x.group === group && Date.now() - x.t < POST_TTL)
    .map((x) => ({ id: x.id, text: x.text, fav: x.fav, t: x.t, mine: x.token === token }));

  socket.on('board:list', (p) => {
    const group = GROUPS.includes(p?.group) ? p.group : null;
    if (group) socket.emit('board:list', listFor(group, clean(p?.token, 40)));
  });

  socket.on('board:post', (p) => {
    const group = GROUPS.includes(p?.group) ? p.group : null;
    const token = clean(p?.token, 40);
    if (!group || token.length < 8) return;
    if (banned('tk:' + token, 'ip:' + ip)) return note('banned');
    if (Date.now() - (postT.get(token) || 0) < 20000) return note('slow');
    const text = clean(p.text, 150);
    if (!text) return;
    const why = inspect(text);
    if (why) return note(why);
    postT.set(token, Date.now());
    posts = posts.filter((x) => x.token !== token); // 1인 1글
    posts.unshift({ id: rnd(8), token, group, fav: MEMBERS.includes(p.fav) ? p.fav : MEMBERS[0], text, t: Date.now() });
    posts = posts.slice(0, 100);
    io.emit('board:changed');
  });

  socket.on('board:del', (p) => {
    const token = clean(p?.token, 40);
    const before = posts.length;
    posts = posts.filter((x) => !(x.id === p?.id && x.token === token)); // 작성자 token만 삭제 가능
    if (posts.length !== before) io.emit('board:changed');
  });

  // 연결 요청: 같은 연령대 글에만 보낼 수 있고, 작성자가 수락해야 대화가 시작된다
  socket.on('board:connect', (id) => {
    const b = me();
    const post = posts.find((x) => x.id === id);
    if (!b || !b.group || !post || post.token === b.token || post.group !== b.group) return;
    if (banned('tk:' + b.token, 'ip:' + ip)) return note('banned');
    if (!limit(b, 'lastReq', 10000)) return note('slow');
    if (b.state === 'chat') return note('in_chat');
    const a = S.get(post.token);
    if (!a || !a.sid || blocked(a, b)) return note('author_off');
    if (a.state === 'chat' || (a.req && Date.now() - a.req.t < 30000)) return note('author_busy');
    a.req = { from: b.token, t: Date.now() };
    send(a.token, 'req', { fav: b.fav });
    note('req_sent');
  });

  socket.on('req:answer', (ok) => {
    const a = me();
    if (!a || !a.req) return;
    const r = a.req; a.req = null;
    if (Date.now() - r.t > 30000) return;
    const b = S.get(r.from);
    if (!ok) return send(b?.token, 'notice', { k: 'req_no' });
    if (!b || !b.sid || a.state === 'chat' || b.state === 'chat' || a.group !== b.group || blocked(a, b)) return note('req_fail');
    link(a, b);
    posts = posts.filter((x) => x.token !== a.token);
    io.emit('board:changed');
  });

  // 연결이 끊겨도 GRACE 동안 대화를 유지하고, 돌아오면(hello) 이어서 진행
  socket.on('disconnect', () => {
    ipConns.set(ip, Math.max(0, (ipConns.get(ip) || 1) - 1));
    const tok = bySid.get(sid);
    bySid.delete(sid);
    const s = S.get(tok);
    if (!s || s.sid !== sid) return;
    s.sid = null;
    if (s.state === 'chat') send(s.partner, 'peer', { online: false });
    s.timer = setTimeout(() => {
      unlink(s.token, 'disconnected');
      leaveQueue(s.token);
      S.delete(s.token);
    }, GRACE);
  });
});

setInterval(() => {
  const now = Date.now();
  posts = posts.filter((x) => now - x.t < POST_TTL);
  for (const [k, v] of bans) if (v < now) bans.delete(k);
  for (const [k, v] of postT) if (now - v > 60e3) postT.delete(k);
}, 60e3);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('listening on ' + PORT));
