// 익명 랜덤 채팅 서버 (메시지는 저장하지 않고 메모리에서만 중계합니다)
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const INDEX = String.raw`<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>CORTIS 팬 랜덤 채팅</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{--bg:#d9f7ee;--fg:#14332d;--sub:#4f7a70;--line:#a9e3d3;--pri:#0f9d86;--me:#0f9d86;--you:#ffffff;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--bg:#10302a;--fg:#e6fbf5;--sub:#8fc4b6;--line:#1f4d43;--you:#1b4a40;--pri:#1fb89d;--me:#16977f}}
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;background:var(--bg);color:var(--fg);display:flex;flex-direction:column}
header{padding:12px 16px;border-bottom:1px solid var(--line);font-weight:700}
main{flex:1;min-height:0;display:flex;flex-direction:column;max-width:640px;width:100%;margin:0 auto}
.box{padding:20px 16px;overflow:auto}
label{display:block;font-size:13px;color:var(--sub);margin:16px 0 6px}
input,textarea,select,button{font:inherit;color:inherit}
input[type=text],textarea,select{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:transparent}
button{border:0;border-radius:10px;padding:11px 16px;background:var(--pri);color:#fff;cursor:pointer}
button.ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}
button:disabled{opacity:.4}
.seg{display:flex;gap:8px}.seg button{flex:1}
.seg button:not(.on){background:transparent;color:var(--fg);border:1px solid var(--line)}
.note{font-size:12px;color:var(--sub);line-height:1.6;margin-top:14px}
.tabs{display:flex;border-bottom:1px solid var(--line)}
.tabs button{flex:1;border-radius:0;background:transparent;color:var(--sub)}
.tabs button.on{color:var(--fg);box-shadow:inset 0 -2px var(--pri);font-weight:700}
.panel{flex:1;min-height:0;display:none;flex-direction:column}.panel.on{display:flex}
#log{flex:1;overflow:auto;padding:12px 16px;display:flex;flex-direction:column;gap:6px}
.m{max-width:78%;padding:8px 12px;border-radius:14px;white-space:pre-wrap;word-break:break-word}
.m.me{align-self:flex-end;background:var(--me);color:#fff}.m.you{align-self:flex-start;background:var(--you)}
.sys{align-self:center;font-size:12px;color:var(--sub);text-align:center}
.bar{display:flex;gap:8px;padding:10px 16px;border-top:1px solid var(--line)}
.bar input{flex:1;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:transparent}
.top{display:flex;gap:8px;padding:8px 16px;border-bottom:1px solid var(--line);align-items:center;font-size:13px;color:var(--sub)}
.top .sp{flex:1}.top button{padding:6px 10px;font-size:13px}
.center{margin:auto;text-align:center;padding:24px;color:var(--sub)}
.post{border:1px solid var(--line);border-radius:12px;padding:12px;margin:0 16px 10px}
.post small{color:var(--sub)}.post.hl{border-color:var(--pri)}
.hide{display:none!important}
</style>
</head>
<body>
<header>CORTIS 팬 랜덤 채팅</header>
<main>
  <section id="setup" class="box">
    <label>연령대 (같은 연령대끼리만 연결돼요)</label>
    <div class="seg" id="grp"><button data-v="adult" class="on">성인 (만 19세 이상)</button><button data-v="minor">미성년자</button></div>
    <label>내 최애</label>
    <select id="fav"><option>마틴</option><option>건호</option><option>성현</option><option>제임스</option><option>주훈</option><option>올팬</option></select>
    <label>상대 최애</label>
    <select id="favMode"><option value="same">나와 같은 최애만</option><option value="any">상관없음 (같은 멤버 팬 우선 연결)</option></select>
    <label style="display:flex;gap:8px;align-items:center;color:var(--fg)"><input type="checkbox" id="agree"> <span><a href="/terms.html" target="_blank">이용약관</a>을 읽었고 동의해요</span></label>
    <button id="go" style="width:100%;margin-top:10px">시작하기</button>
    <p class="note">모든 사용자는 익명이에요. 닉네임도 계정도 없고, 대화 내용은 서버에 저장되지 않아요.<br>
    연령대는 직접 선택하는 값이라 확인할 수 없어요. 이름·연락처·SNS·학교 등 개인정보는 절대 알려주지 마세요. 불편하면 언제든 신고/나가기를 누르세요.</p>
  </section>

  <section id="app" class="hide" style="flex:1;min-height:0;display:flex;flex-direction:column">
    <div class="tabs"><button id="t1" class="on">채팅</button><button id="t2">찾기 게시판</button></div>

    <div id="p1" class="panel on">
      <div class="top"><span id="info">대기 중이 아니에요</span><span class="sp"></span>
        <button class="ghost hide" id="rep">신고</button><button class="ghost hide" id="out">나가기</button></div>
      <div id="log"></div>
      <div id="idle" class="center">
        <button id="find">상대 찾기</button>
        <div id="after" class="hide" style="margin-top:12px"><button class="ghost" id="toBoard">끊긴 상대를 게시판에서 찾기</button></div>
      </div>
      <div class="bar hide" id="bar"><input id="txt" maxlength="500" placeholder="메시지" autocomplete="off"><button id="send">전송</button></div>
    </div>

    <div id="p2" class="panel" style="overflow:auto">
      <div style="padding:16px">
        <div class="note" style="margin:0 0 8px">대화가 끊겼나요? 마지막 대화 코드(<b id="lc">없음</b>)로 글을 남기면, 그 대화에 있던 상대에게만 "연결" 버튼이 보여요. 글은 같은 연령대끼리만 보이고 3시간 뒤 사라져요.</div>
        <textarea id="ptxt" rows="2" maxlength="150" placeholder="예: 아까 ○○ 얘기하던 사람 찾아요"></textarea>
        <button id="post" style="margin-top:8px;width:100%">글 올리기</button>
        <div id="perr" class="note" style="color:#d63031"></div>
      </div>
      <div id="plist"></div>
    </div>
  </section>
</main>
<script src="/socket.io/socket.io.js"></script>
<script>
const $=id=>document.getElementById(id), s=io();
const token=localStorage.rt||(localStorage.rt=crypto.randomUUID().replace(/-/g,''));
let group='adult', profile=null, inChat=false, lastCode=localStorage.lc||'';
$('lc').textContent=lastCode||'없음';

$('grp').onclick=e=>{const b=e.target.closest('button');if(!b)return;[...$('grp').children].forEach(x=>x.classList.toggle('on',x===b));group=b.dataset.v;};
$('go').onclick=()=>{
  if(!$('agree').checked){alert('이용약관에 동의해주세요.');return;}
  profile={group,fav:$('fav').value,favMode:$('favMode').value,token};
  $('setup').classList.add('hide');$('app').classList.remove('hide');
  s.emit('start',profile);
};
function log(t,c){const d=document.createElement('div');d.className=c;d.textContent=t;$('log').appendChild(d);$('log').scrollTop=1e9;}
function ui(mode){ // idle | wait | chat
  inChat=mode==='chat';
  $('idle').classList.toggle('hide',mode==='chat');$('bar').classList.toggle('hide',mode!=='chat');
  $('rep').classList.toggle('hide',mode!=='chat');$('out').classList.toggle('hide',mode==='idle');
  $('out').textContent=mode==='wait'?'취소':'나가기';
  $('find').classList.toggle('hide',mode==='wait');
  $('info').textContent=mode==='wait'?'상대를 찾는 중…':mode==='idle'?'대기 중이 아니에요':$('info').textContent;
}
$('find').onclick=()=>{$('log').innerHTML='';$('after').classList.add('hide');s.emit('start',profile);};
$('out').onclick=()=>{inChat?s.emit('leave'):s.emit('cancel');ui('idle');if(inChat)log('대화를 종료했어요.','sys');$('after').classList.remove('hide');};
$('rep').onclick=()=>{if(confirm('신고하고 대화를 끝낼까요? 이 상대와는 다시 연결되지 않아요.')){s.emit('report');ui('idle');log('신고했어요. 대화가 종료됐어요.','sys');}};
function send(){const v=$('txt').value.trim();if(!v)return;s.emit('msg',v);log(v,'m me');$('txt').value='';}
$('send').onclick=send;$('txt').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)send();};
$('txt').oninput=()=>s.emit('typing');

s.on('notice',m=>log(m,'sys'));
s.on('waiting',()=>{ui('wait');log('같은 연령대 상대를 찾고 있어요…','sys');});
s.on('matched',d=>{
  $('log').innerHTML='';ui('chat');lastCode=d.code;localStorage.lc=d.code;$('lc').textContent=d.code;
  $('info').textContent='상대 최애: '+d.fav+' · 코드 '+d.code;
  log('연결됐어요! 개인정보는 알려주지 마세요.','sys');
});
let tt;s.on('typing',()=>{if(!inChat)return;const i=$('info'),o=i.textContent;if(!o.includes('입력'))i.textContent=o+' · 입력 중…';clearTimeout(tt);tt=setTimeout(()=>i.textContent=i.textContent.replace(' · 입력 중…',''),1200);});
s.on('msg',d=>log(d.text,'m you'));
s.on('ended',d=>{ui('idle');log(d.reason==='reported'?'상대가 대화를 종료했어요.':d.reason==='disconnected'?'상대의 연결이 끊겼어요.':'상대가 나갔어요.','sys');$('after').classList.remove('hide');});
s.on('connect',()=>{if(profile&&inChat){ui('idle');log('연결이 끊겼다 복구됐어요. 게시판에서 상대를 찾아보세요.','sys');$('after').classList.remove('hide');}});

// ----- 탭 & 게시판 -----
function tab(n){[1,2].forEach(i=>{$('t'+i).classList.toggle('on',i===n);$('p'+i).classList.toggle('on',i===n);});if(n===2)loadBoard();}
$('t1').onclick=()=>tab(1);$('t2').onclick=()=>tab(2);$('toBoard').onclick=()=>tab(2);
function loadBoard(){if(profile)s.emit('board:list',{group:profile.group,token});}
s.on('board:changed',()=>{if($('p2').classList.contains('on'))loadBoard();});
s.on('board:err',m=>$('perr').textContent=m);
s.on('board:list',list=>{
  const box=$('plist');box.innerHTML='';
  if(!list.length){const d=document.createElement('div');d.className='center';d.textContent='아직 글이 없어요.';box.appendChild(d);return;}
  for(const p of list){
    const d=document.createElement('div');d.className='post'+(p.canClaim?' hl':'');
    const t=document.createElement('div');t.textContent=p.text;d.appendChild(t);
    const m=document.createElement('small');m.textContent='최애 '+p.fav+' · 코드 '+p.code+' · '+Math.max(1,Math.round((Date.now()-p.t)/60000))+'분 전';d.appendChild(m);
    if(p.canClaim){const b=document.createElement('button');b.textContent='저예요! 다시 연결';b.style.cssText='display:block;margin-top:8px';b.onclick=()=>{s.emit('board:claim',p.id);tab(1);};d.appendChild(b);}
    if(p.mine){const b=document.createElement('button');b.className='ghost';b.textContent='삭제';b.style.cssText='display:block;margin-top:8px';b.onclick=()=>s.emit('board:del',p.id);d.appendChild(b);}
    box.appendChild(d);
  }
});
$('post').onclick=()=>{$('perr').textContent='';const text=$('ptxt').value.trim();
  if(!lastCode)return $('perr').textContent='아직 대화 기록이 없어요.';
  if(!text)return;s.emit('board:post',{text,code:lastCode});$('ptxt').value='';};
</script>
</body>
</html>
`;
const TERMS = String.raw`<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>이용약관</title>
<style>:root{color-scheme:light dark}body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;max-width:640px;margin:0 auto;padding:20px 16px;line-height:1.7}h1{font-size:20px}h2{font-size:15px;margin-top:22px}</style></head><body>
<h1>이용약관 및 안내</h1>
<p style="font-size:13px;opacity:.7">※ 서비스 운영자가 실제 상황에 맞게 수정하고, 공개 전 법률 전문가의 검토를 받아야 하는 초안입니다.</p>
<h2>1. 익명 서비스</h2><p>이 서비스는 회원가입 없이 익명으로 이용합니다. 대화 내용은 서버에 저장되지 않고 상대에게 전달하는 데에만 쓰입니다. 다만 신고 접수 시각, 접속 제한을 위한 IP 등 최소한의 운영 정보는 일시적으로 기록될 수 있습니다.</p>
<h2>2. 연령대</h2><p>연령대(성인/미성년자)는 이용자가 직접 선택하며, 서비스는 이를 확인하지 못합니다. 같은 연령대끼리만 연결되도록 설계되어 있으니 반드시 사실대로 선택해주세요. 연령대를 속이는 행위는 금지됩니다.</p>
<h2>3. 금지 행위</h2><p>욕설·혐오·괴롭힘, 성적인 대화 요구, 만남 요구, 개인정보(실명, 연락처, SNS, 학교, 위치 등) 요구 또는 공유, 광고·사기·불법 행위, 타인 사칭, 서비스 방해 행위.</p>
<h2>4. 제재</h2><p>부적절한 표현이나 연락처 공유 시도는 자동으로 차단되고, 경고가 누적되면 이용이 제한됩니다. 서로 다른 여러 이용자에게 신고가 접수되면 일정 기간 이용이 제한될 수 있습니다.</p>
<h2>5. 안전 수칙</h2><p>낯선 사람에게 개인정보를 알려주지 마세요. 불편하거나 위험하다고 느끼면 즉시 신고하고 나가세요. 대화 상대가 만남이나 사진을 요구하면 대화를 멈추고 보호자나 신뢰할 수 있는 어른, 또는 경찰(112)·청소년 상담(1388)에 알려주세요.</p>
<h2>6. 책임</h2><p>이용자 간 대화는 이용자 본인의 책임입니다. 서비스는 상대의 신원이나 발언을 보증하지 않습니다.</p>
</body></html>
`;
app.get('/', (_q, r) => r.type('html').send(INDEX));
app.get('/terms.html', (_q, r) => r.type('html').send(TERMS));
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 2e4 });

const rnd = (n) => Math.random().toString(36).slice(2, 2 + n).toUpperCase();
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const GROUPS = ['adult', 'minor'];
const MEMBERS = ['마틴', '건호', '성현', '제임스', '주훈', '올팬']; // CORTIS 멤버 = 최애 선택지

const users = new Map();    // socket.id -> { token, group, fav, favMode, state, code, lastMsg, lastPost }
const byToken = new Map();  // token -> socket.id
const chats = new Map();    // code -> { members:Set(token), group, created }
const blocks = new Map();   // token -> Set(token)  (신고한 상대와는 다시 매칭 안 됨)
let queue = [];             // 대기 중인 socket.id
let posts = [];             // 게시판 글
const POST_TTL = 3 * 3600e3;

// ===== 안전장치 =====
app.set('trust proxy', 1); // Render/Railway 등 프록시 뒤에서 실제 IP를 쓰기 위함
const BANNED_WORDS = ['시발','씨발','ㅅㅂ','병신','ㅂㅅ','좆','지랄','개새끼','섹스','야동','성관계','조건만남','원나잇','몸캠','번개만남','노출사진','나체'];
// 개인정보 교환 시도 (전화번호, 링크, SNS/메신저 아이디 유도)
const CONTACT_RE = /(01[016789][\s.\-]?\d{3,4}[\s.\-]?\d{4})|(https?:\/\/|www\.|\.com|\.kr)|(카톡|카카오|오픈채팅|인스타|텔레그램|텔레|디엠|dm|라인id|디코|디스코드|snap|스냅)/i;
const norm = (t) => t.toLowerCase().replace(/[\s.,!?~\-_*^]+/g, '');
function inspect(text) {
  const n = norm(text);
  if (BANNED_WORDS.some((w) => n.includes(w))) return '부적절한 표현이 포함돼 전송되지 않았어요.';
  if (CONTACT_RE.test(text) || CONTACT_RE.test(n)) return '연락처·SNS·링크는 보낼 수 없어요. 개인정보를 지켜주세요.';
  return null;
}
const bans = new Map();     // 'ip:x' 또는 'tk:x' -> 해제 시각
const banned = (...keys) => keys.some((k) => (bans.get(k) || 0) > Date.now());
const ban = (keys, ms) => keys.forEach((k) => bans.set(k, Date.now() + ms));
const strikes = new Map();  // token -> 필터 위반 횟수
const reporters = new Map(); // 피신고 token -> Set(신고한 token)
const ipConns = new Map();  // ip -> 동시 접속 수
const MAX_CONN_PER_IP = 4;

const blocked = (a, b) => (blocks.get(a.token)?.has(b.token)) || (blocks.get(b.token)?.has(a.token));

// 연령대는 반드시 같은 그룹끼리만 연결됩니다 (성인↔성인, 미성년↔미성년).
function compatible(a, b) {
  if (a.group !== b.group) return false;
  if (blocked(a, b)) return false;
  // 올팬은 모든 멤버 팬과 '같은 최애'로 취급
  const sameFav = a.fav === b.fav || a.fav === '올팬' || b.fav === '올팬';
  if ((a.favMode === 'same' || b.favMode === 'same') && !sameFav) return false;
  return true;
}

function createChat(sidA, sidB) {
  const a = users.get(sidA), b = users.get(sidB);
  if (!a || !b) return;
  queue = queue.filter((id) => id !== sidA && id !== sidB);
  const code = rnd(5);
  chats.set(code, { members: new Set([a.token, b.token]), group: a.group, created: Date.now() });
  for (const [sid, me, other] of [[sidA, a, b], [sidB, b, a]]) {
    me.state = 'chat'; me.code = code;
    io.sockets.sockets.get(sid)?.join('c:' + code);
    io.to(sid).emit('matched', { code, fav: other.fav });
  }
}

function endChat(sid, reason = 'left') {
  const u = users.get(sid);
  if (!u || u.state !== 'chat') return;
  const room = 'c:' + u.code;
  io.to(room).except(sid).emit('ended', { reason });
  for (const id of io.sockets.adapter.rooms.get(room) || []) {
    const o = users.get(id);
    if (o) { o.state = 'idle'; io.sockets.sockets.get(id)?.leave(room); }
  }
  u.state = 'idle';
  io.sockets.sockets.get(sid)?.leave(room);
}

function tryMatch(sid) {
  const me = users.get(sid);
  const pool = queue.filter((id) => id !== sid).map((id) => [id, users.get(id)]).filter(([, o]) => o);
  // 같은 최애끼리 먼저, 그다음 조건에 맞는 아무나
  const hit = pool.find(([, o]) => compatible(me, o) && o.fav === me.fav)
           || pool.find(([, o]) => compatible(me, o));
  if (hit) createChat(sid, hit[0]);
  else if (!queue.includes(sid)) { queue.push(sid); me.state = 'wait'; io.to(sid).emit('waiting'); }
}

io.on('connection', (socket) => {
  const sid = socket.id;
 const ip = (socket.handshake.headers['x-forwarded-for'] || '').split(',')[0].trim() || socket.handshake.address;
socket.data.ip = ip;
  if (banned('ip:' + ip) || (ipConns.get(ip) || 0) >= MAX_CONN_PER_IP) {
    socket.emit('notice', '지금은 접속할 수 없어요. 잠시 후 다시 시도해주세요.');
    return socket.disconnect(true);
  }
  ipConns.set(ip, (ipConns.get(ip) || 0) + 1);
  const rate = { n: 0, t: Date.now() };
  socket.use((_pkt, next) => { // 소켓당 초당 20개 이벤트 초과 시 차단
    const now = Date.now();
    if (now - rate.t > 1000) { rate.n = 0; rate.t = now; }
    return ++rate.n > 20 ? next(new Error('rate')) : next();
  });
  socket.on('error', () => {});
  const limit = (key, ms) => { const u = users.get(sid); const n = Date.now(); if (n - (u[key] || 0) < ms) return false; u[key] = n; return true; };

  socket.on('start', (p) => {
    const group = GROUPS.includes(p?.group) ? p.group : null;
    const token = clean(p?.token, 40);
    if (!group || token.length < 8) return;
    if (banned('tk:' + token, 'ip:' + ip)) return socket.emit('notice', '이용이 제한된 상태예요. 나중에 다시 시도해주세요.');
    const prev = users.get(sid);
    if (prev) { endChat(sid); queue = queue.filter((id) => id !== sid); }
    users.set(sid, { token, group, fav: MEMBERS.includes(p.fav) ? p.fav : MEMBERS[0], favMode: p.favMode === 'same' ? 'same' : 'any', state: 'idle', code: null });
    byToken.set(token, sid);
    tryMatch(sid);
  });

  socket.on('msg', (t) => {
    const u = users.get(sid);
    if (!u || u.state !== 'chat' || !limit('lastMsg', 250)) return;
    const text = clean(t, 500);
    if (!text) return;
    const why = inspect(text);
    if (why) {
      const n = (strikes.get(u.token) || 0) + 1; strikes.set(u.token, n);
      socket.emit('notice', why + ` (경고 ${n}/3)`);
      if (n >= 3) { strikes.delete(u.token); ban(['tk:' + u.token], 10 * 60e3); endChat(sid, 'left'); socket.emit('notice', '경고가 쌓여 10분간 이용이 제한돼요.'); }
      return;
    }
    socket.to('c:' + u.code).emit('msg', { text });
  });
  socket.on('typing', () => { const u = users.get(sid); if (u?.state === 'chat') socket.to('c:' + u.code).emit('typing'); });

  socket.on('leave', () => { endChat(sid); });
  socket.on('cancel', () => { queue = queue.filter((id) => id !== sid); const u = users.get(sid); if (u?.state === 'wait') u.state = 'idle'; });

  socket.on('report', () => {
    const u = users.get(sid);
    if (!u || u.state !== 'chat') return;
    for (const id of io.sockets.adapter.rooms.get('c:' + u.code) || []) {
      const o = users.get(id);
      if (o && id !== sid) {
        (blocks.get(u.token) || blocks.set(u.token, new Set()).get(u.token)).add(o.token);
        console.log('[report]', new Date().toISOString(), u.code); // 내용은 저장하지 않음
        const set = reporters.get(o.token) || reporters.set(o.token, new Set()).get(o.token);
        set.add(u.token);
        if (set.size >= 3) { // 서로 다른 3명에게 신고되면 24시간 제한
          const oSock = io.sockets.sockets.get(id);
          ban(['tk:' + o.token, 'ip:' + oSock?.handshake.address], 24 * 3600e3);
          reporters.delete(o.token);
          oSock?.emit('notice', '신고가 누적되어 24시간 동안 이용이 제한돼요.');
        }
      }
    }
    endChat(sid, 'reported');
  });

  // ----- 게시판: 연결이 끊겼을 때 그 사람을 찾는 곳 (같은 연령대 그룹 안에서만 보임) -----
  const listFor = (u) => posts
    .filter((x) => x.group === u.group && Date.now() - x.t < POST_TTL)
    .map((x) => ({
      id: x.id, text: x.text, fav: x.fav, t: x.t, code: x.code,
      mine: x.token === u.token,
      canClaim: x.token !== u.token && !!chats.get(x.code)?.members.has(u.token),
    }));

  socket.on('board:list', (p) => {
    const group = GROUPS.includes(p?.group) ? p.group : null;
    const token = clean(p?.token, 40);
    if (!group || token.length < 8) return;
    socket.emit('board:list', listFor({ group, token }));
  });

  socket.on('board:post', (p) => {
    const u = users.get(sid);
    if (!u || !limit('lastPost', 20000)) return socket.emit('board:err', '잠시 후 다시 올려주세요.');
    const code = clean(p?.code, 5).toUpperCase();
    const text = clean(p?.text, 150);
    if (text && inspect(text)) return socket.emit('board:err', inspect(text));
    if (!text || !chats.get(code)?.members.has(u.token)) return socket.emit('board:err', '내가 참여했던 대화의 코드만 쓸 수 있어요.');
    posts = posts.filter((x) => x.token !== u.token); // 1인 1글
    posts.unshift({ id: rnd(8), token: u.token, group: u.group, fav: u.fav, code, text, t: Date.now() });
    posts = posts.slice(0, 100);
    io.emit('board:changed');
  });

  socket.on('board:del', (id) => {
    const u = users.get(sid);
    if (!u) return;
    posts = posts.filter((x) => !(x.id === id && x.token === u.token));
    io.emit('board:changed');
  });

  socket.on('board:claim', (id) => {
    const me = users.get(sid);
    const post = posts.find((x) => x.id === id);
    if (!me || !post || post.token === me.token || !chats.get(post.code)?.members.has(me.token)) return;
    const otherSid = byToken.get(post.token);
    const other = users.get(otherSid);
    if (!other || other.group !== me.group || blocked(me, other)) return socket.emit('board:err', '상대가 지금 접속해 있지 않아요.');
    endChat(sid); endChat(otherSid);
    createChat(sid, otherSid);
    posts = posts.filter((x) => x.id !== id);
    io.emit('board:changed');
  });

  socket.on('disconnect', () => {
    ipConns.set(ip, Math.max(0, (ipConns.get(ip) || 1) - 1));
    const u = users.get(sid);
    if (!u) return;
    endChat(sid, 'disconnected');
    queue = queue.filter((id) => id !== sid);
    if (byToken.get(u.token) === sid) byToken.delete(u.token);
    users.delete(sid);
  });
});

setInterval(() => {
  const now = Date.now();
  posts = posts.filter((x) => now - x.t < POST_TTL);
  for (const [k, v] of bans) if (v < now) bans.delete(k);
  for (const [c, v] of chats) if (now - v.created > 24 * 3600e3) chats.delete(c);
}, 60e3);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('listening on ' + PORT));
