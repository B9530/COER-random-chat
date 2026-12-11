const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
app.set('trust proxy', 1);
const INDEX = String.raw`<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>CORTIS Random Chat</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{--bg:#d9f7ee;--fg:#14332d;--sub:#4f7a70;--line:#a9e3d3;--pri:#0f9d86;--you:#fff;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--bg:#10302a;--fg:#e6fbf5;--sub:#8fc4b6;--line:#1f4d43;--you:#1b4a40;--pri:#16977f}}
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;background:var(--bg);color:var(--fg);display:flex;flex-direction:column}
header{padding:10px 16px;border-bottom:1px solid var(--line);font-weight:700;display:flex;align-items:center}
header span{flex:1}header button{padding:5px 10px;font-size:13px}
main{flex:1;min-height:0;display:flex;flex-direction:column;max-width:640px;width:100%;margin:0 auto}
.box{padding:8px 16px 20px;overflow:auto}
label{display:block;font-size:13px;color:var(--sub);margin:16px 0 6px}
input,textarea,select,button{font:inherit;color:inherit}
select,textarea{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:transparent}
button{border:0;border-radius:10px;padding:11px 16px;background:var(--pri);color:#fff;cursor:pointer}
button.g{background:transparent;color:var(--fg);border:1px solid var(--line)}
.seg{display:flex;gap:8px}.seg button{flex:1}.seg button:not(.on){background:transparent;color:var(--fg);border:1px solid var(--line)}
.note{font-size:12px;color:var(--sub);line-height:1.6;margin-top:14px}
.tabs{display:flex;border-bottom:1px solid var(--line)}
.tabs button{flex:1;border-radius:0;background:transparent;color:var(--sub)}
.tabs button.on{color:var(--fg);box-shadow:inset 0 -2px var(--pri);font-weight:700}
.panel{flex:1;min-height:0;display:none;flex-direction:column}.panel.on{display:flex}
#log{flex:1;overflow:auto;padding:12px 16px;display:flex;flex-direction:column;gap:6px}
.m{max-width:78%;padding:8px 12px;border-radius:14px;white-space:pre-wrap;word-break:break-word}
.m.me{align-self:flex-end;background:var(--pri);color:#fff}.m.you{align-self:flex-start;background:var(--you)}
.sys{align-self:center;font-size:12px;color:var(--sub);text-align:center}
.bar{display:flex;gap:8px;padding:10px 16px;border-top:1px solid var(--line)}
.bar input{flex:1;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:transparent}
.top{display:flex;gap:8px;padding:8px 16px;border-bottom:1px solid var(--line);align-items:center;font-size:13px;color:var(--sub)}
.top i{flex:1}.top button{padding:6px 10px;font-size:13px}
.post{border:1px solid var(--line);border-radius:12px;padding:12px;margin:0 16px 10px}
.post small{color:var(--sub)}.post button{display:block;margin-top:8px}
#reqbar{padding:10px 16px;background:var(--pri);color:#fff;display:flex;gap:8px;align-items:center;font-size:14px}
#reqbar span{flex:1}#reqbar button{background:#fff;color:#14332d;padding:6px 12px}
.hide{display:none!important}
</style></head><body>
<header><span data-i="title"></span><button class="g" id="lang">EN</button></header>
<main>
<div class="tabs"><button id="t1" class="on" data-i="t1"></button><button id="t2" data-i="t2"></button></div>
<div id="reqbar" class="hide"><span id="reqtxt"></span><button id="ok" data-i="accept"></button><button id="no" data-i="decline"></button></div>

<div id="p1" class="panel on">
 <section id="setup" class="box">
  <div id="endmsg" class="note hide" style="margin-top:12px"><span id="endtxt"></span> <button class="g" id="toB" style="padding:6px 10px;font-size:13px" data-i="toBoard"></button></div>
  <label data-i="age"></label>
  <div class="seg" id="grp"><button data-v="adult" data-i="adult"></button><button data-v="minor" data-i="minor"></button></div>
  <label data-i="myfav"></label><select id="fav"></select>
  <label data-i="peerfav"></label><select id="favMode"><option value="same" data-i="same"></option><option value="any" data-i="any"></option></select>
  <label style="display:flex;gap:8px;align-items:center;color:var(--fg)"><input type="checkbox" id="agree"> <span><a id="tl" href="/terms.html" target="_blank" data-i="terms"></a> <span data-i="agree2"></span></span></label>
  <button id="find" style="width:100%;margin-top:12px" data-i="find"></button>
  <p class="note" data-i="note"></p>
 </section>
 <div id="chatview" class="hide" style="flex:1;min-height:0;display:flex;flex-direction:column">
  <div class="top"><span id="info"></span><i></i><button class="g hide" id="rep" data-i="report"></button><button class="g" id="out"></button></div>
  <div id="log"></div>
  <div class="bar hide" id="bar"><input id="txt" maxlength="500" autocomplete="off"><button id="send" data-i="send"></button></div>
 </div>
</div>

<div id="p2" class="panel" style="overflow:auto">
 <div style="padding:16px">
  <div class="note" style="margin:0 0 8px" data-i="bhelp"></div>
  <textarea id="ptxt" rows="2" maxlength="150"></textarea>
  <button id="post" style="margin-top:8px;width:100%" data-i="postbtn"></button>
  <div id="perr" class="note" style="color:#d63031"></div>
 </div>
 <div id="plist"></div>
</div>
</main>
<script src="/socket.io/socket.io.js"></script>
<script>
const $=id=>document.getElementById(id),s=io();
const FAV=['마틴','건호','성현','제임스','주훈','올팬'];
const EN={'마틴':'Martin','건호':'Keonho','성현':'Seonghyeon','제임스':'James','주훈':'Juhoon','올팬':'All fans'};
const L={ko:{title:'CORTIS 팬 랜덤 채팅',t1:'채팅',t2:'찾기 게시판',age:'연령대 (같은 연령대끼리만 연결돼요)',adult:'성인 (만 19세 이상)',minor:'미성년자',myfav:'내 최애',peerfav:'상대 최애',same:'나와 같은 최애만',any:'상관없음 (같은 멤버 팬 우선 연결)',terms:'이용약관',agree2:'을 읽었고 동의해요',find:'상대 찾기',
note:'모든 사용자는 익명이에요. 닉네임도 계정도 없고, 대화 내용은 서버에 저장되지 않아요. 연령대는 직접 선택하는 값이라 확인할 수 없어요. 이름·연락처·SNS·학교 등 개인정보는 절대 알려주지 마세요. 불편하면 언제든 신고/나가기를 누르세요.',
searching:'상대를 찾는 중…',cancel:'취소',leave:'나가기',report:'신고',send:'전송',msgph:'메시지',toBoard:'게시판에서 찾기',
bhelp:'끊긴 상대나 같은 연령대 팬을 찾고 싶을 때 글을 남겨보세요. 다른 사람이 "연결 요청"을 보내면 내가 수락해야 대화가 시작돼요. 글은 같은 연령대끼리만 보이고 3시간 뒤 사라져요.',
postph:'예: 아까 ○○ 얘기하던 사람 찾아요',postbtn:'글 올리기',del:'삭제',reqbtn:'연결 요청',nopost:'아직 글이 없어요.',pickage:'채팅 탭에서 연령대를 먼저 선택해주세요.',
need_age:'연령대를 선택해주세요.',need_agree:'이용약관에 동의해주세요.',confirm_report:'신고하고 대화를 끝낼까요? 이 상대와는 다시 연결되지 않아요.',
peerlbl:'상대 최애',matched:'연결됐어요! 개인정보는 알려주지 마세요.',resumed:'대화가 복구됐어요.',
end_left:'상대가 나갔어요.',end_reported:'상대가 대화를 종료했어요.',end_disc:'상대의 연결이 끊겼어요.',you_left:'대화를 종료했어요.',you_rep:'신고했어요. 대화가 종료됐어요.',
peer_off:'상대 연결이 불안정해요. 잠시 기다리는 중…',peer_back:'상대가 돌아왔어요.',reconnected:'연결이 복구됐어요.',lost:'서버가 다시 시작되어 대화가 종료됐어요.',
req_in:'{f} 팬이 대화를 요청했어요.',accept:'수락',decline:'거절',min:'분 전',
filter_bad:'부적절한 표현이 포함돼 전송되지 않았어요.',filter_contact:'연락처·SNS·링크는 보낼 수 없어요. 개인정보를 지켜주세요.',warn:'경고',strikes3:'경고가 쌓여 10분간 이용이 제한돼요.',
banned:'이용이 제한된 상태예요. 나중에 다시 시도해주세요.',busy:'지금은 접속할 수 없어요. 잠시 후 다시 시도해주세요.',slow:'잠시 후 다시 시도해주세요.',in_chat:'대화 중에는 요청할 수 없어요.',
author_off:'작성자가 지금 접속해 있지 않아요.',author_busy:'작성자가 지금 다른 대화 중이거나 요청을 처리 중이에요.',req_sent:'요청을 보냈어요. 수락하면 대화가 시작돼요.',req_no:'상대가 요청을 거절했어요.',req_fail:'연결할 수 없었어요.',reported_you:'신고가 누적되어 24시간 동안 이용이 제한돼요.',other_tab:'다른 창에서 접속해서 이 창은 종료돼요.'},
en:{title:'CORTIS Fan Random Chat',t1:'Chat',t2:'Find board',age:'Age group (you only match within your group)',adult:'Adult (19+)',minor:'Minor (under 19)',myfav:'My bias',peerfav:'Match with',same:'Same bias only',any:'Anyone (same bias first)',terms:'Terms',agree2:'- I have read and agree',find:'Find a partner',
note:'Everyone is anonymous: no accounts, no nicknames, and chats are not stored on the server. Your age group is self-selected and cannot be verified. Never share your name, contact info, social media or school. Use Report/Leave anytime if you feel uncomfortable.',
searching:'Looking for a partner…',cancel:'Cancel',leave:'Leave',report:'Report',send:'Send',msgph:'Message',toBoard:'Find on board',
bhelp:'Post here to find someone you were chatting with, or other fans in your age group. A chat starts only after you accept someone\'s connect request. Posts are visible only within your age group and disappear after 3 hours.',
postph:'e.g. Looking for the person who was talking about ...',postbtn:'Post',del:'Delete',reqbtn:'Request chat',nopost:'No posts yet.',pickage:'Pick your age group in the Chat tab first.',
need_age:'Please select your age group.',need_agree:'Please agree to the Terms.',confirm_report:'Report and end this chat? You will not be matched with this person again.',
peerlbl:'Their bias',matched:'Connected! Do not share personal information.',resumed:'Chat restored.',
end_left:'Your partner left.',end_reported:'Your partner ended the chat.',end_disc:'Your partner disconnected.',you_left:'You ended the chat.',you_rep:'Reported. The chat has ended.',
peer_off:'Your partner\'s connection is unstable. Waiting…',peer_back:'Your partner is back.',reconnected:'Connection restored.',lost:'The server restarted and the chat has ended.',
req_in:'A {f} fan wants to chat.',accept:'Accept',decline:'Decline',min:'min ago',
filter_bad:'Message not sent: inappropriate language.',filter_contact:'Contact info, SNS and links cannot be sent. Protect your privacy.',warn:'Warning',strikes3:'Too many warnings. You are restricted for 10 minutes.',
banned:'Your access is restricted. Please try again later.',busy:'Cannot connect right now. Please try again later.',slow:'Please try again in a moment.',in_chat:'You cannot send requests during a chat.',
author_off:'The author is not online right now.',author_busy:'The author is in another chat or handling a request.',req_sent:'Request sent. The chat starts if they accept.',req_no:'The request was declined.',req_fail:'Could not connect.',reported_you:'Too many reports. You are restricted for 24 hours.',other_tab:'You opened another window, so this one is closed.'}};
let lang=localStorage.lang||((navigator.language||'').indexOf('ko')==0?'ko':'en');
const T=k=>L[lang][k]!==undefined?L[lang][k]:k;
const fn=f=>lang==='en'?(EN[f]||f):f;
const token=localStorage.rt||(localStorage.rt=crypto.randomUUID().replace(/-/g,''));
let group=null,mode='idle',pfav='',list=null,was=false,rt;

function applyLang(){
  document.documentElement.lang=lang;$('lang').textContent=lang==='ko'?'EN':'한국어';
  document.querySelectorAll('[data-i]').forEach(e=>e.textContent=T(e.dataset.i));
  $('txt').placeholder=T('msgph');$('ptxt').placeholder=T('postph');$('tl').href='/terms.html?lang='+lang;
  const f=$('fav'),v=f.value;f.innerHTML='';FAV.forEach(x=>{const o=document.createElement('option');o.value=x;o.textContent=fn(x);f.appendChild(o);});if(v)f.value=v;
  ui(mode);renderBoard();
}
$('lang').onclick=()=>{lang=lang==='ko'?'en':'ko';localStorage.lang=lang;applyLang();};
function prof(){return{token,group,fav:$('fav').value,favMode:$('favMode').value};}
function pushHello(){if(group)s.emit('hello',prof());}
function saveP(){sessionStorage.p=JSON.stringify({group,fav:$('fav').value,favMode:$('favMode').value,agree:$('agree').checked});}
function log(t,c){const d=document.createElement('div');d.className=c;d.textContent=t;$('log').appendChild(d);$('log').scrollTop=1e9;}
function note(d){let m=T(d.k);if(d.n)m+=' ('+T('warn')+' '+d.n+'/3)';log(m,'sys');$('perr').textContent=m;}
function ui(m){mode=m;
  $('setup').classList.toggle('hide',m!=='idle');$('chatview').classList.toggle('hide',m==='idle');
  $('bar').classList.toggle('hide',m!=='chat');$('rep').classList.toggle('hide',m!=='chat');
  $('out').textContent=T(m==='wait'?'cancel':'leave');
  $('info').textContent=m==='wait'?T('searching'):m==='chat'?T('peerlbl')+': '+fn(pfav):'';}
function ended(k){ui('idle');$('endtxt').textContent=T(k);$('endmsg').classList.remove('hide');}

document.querySelectorAll('#grp button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('#grp button').forEach(x=>x.classList.toggle('on',x===b));
  group=b.dataset.v;saveP();pushHello();if($('p2').classList.contains('on'))loadBoard();});
$('fav').onchange=$('favMode').onchange=$('agree').onchange=()=>{saveP();pushHello();};
$('find').onclick=()=>{
  if(!group)return alert(T('need_age'));
  if(!$('agree').checked)return alert(T('need_agree'));
  saveP();$('log').innerHTML='';$('endmsg').classList.add('hide');s.emit('hello',prof());s.emit('find');};
$('out').onclick=()=>{if(mode==='chat'){s.emit('leave');ended('you_left');}else{s.emit('cancel');ui('idle');}};
$('rep').onclick=()=>{if(confirm(T('confirm_report'))){s.emit('report');ended('you_rep');}};
function send(){const v=$('txt').value.trim();if(!v)return;s.emit('msg',v);log(v,'m me');$('txt').value='';}
$('send').onclick=send;$('txt').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)send();};
$('txt').oninput=()=>s.emit('typing');
$('toB').onclick=()=>tab(2);

s.on('connect',()=>{pushHello();if(was&&mode!=='idle')log(T('reconnected'),'sys');was=true;});
s.on('hello:ok',d=>{if(mode!=='idle'&&d.state==='idle'){ended('lost');}});
s.on('notice',note);
s.on('waiting',()=>{if(mode!=='wait'){ui('wait');log(T('searching'),'sys');}});
s.on('matched',d=>{pfav=d.fav;$('reqbar').classList.add('hide');if(d.resumed){ui('chat');log(T('resumed'),'sys');return;}$('log').innerHTML='';ui('chat');log(T('matched'),'sys');});
s.on('peer',d=>log(T(d.online?'peer_back':'peer_off'),'sys'));
let tt;s.on('typing',()=>{if(mode!=='chat')return;const i=$('info');if(i.textContent.indexOf('…')<0)i.textContent+=' …';clearTimeout(tt);tt=setTimeout(()=>ui(mode),1200);});
s.on('msg',d=>log(d.text,'m you'));
s.on('ended',d=>ended(d.reason==='reported'?'end_reported':d.reason==='disconnected'?'end_disc':'end_left'));
s.on('req',d=>{$('reqtxt').textContent=T('req_in').replace('{f}',fn(d.fav));$('reqbar').classList.remove('hide');clearTimeout(rt);rt=setTimeout(()=>$('reqbar').classList.add('hide'),30000);});
$('ok').onclick=()=>{s.emit('req:answer',true);$('reqbar').classList.add('hide');};
$('no').onclick=()=>{s.emit('req:answer',false);$('reqbar').classList.add('hide');};

function tab(n){[1,2].forEach(i=>{$('t'+i).classList.toggle('on',i===n);$('p'+i).classList.toggle('on',i===n);});if(n===2)loadBoard();}
$('t1').onclick=()=>tab(1);$('t2').onclick=()=>tab(2);
function loadBoard(){if(group)s.emit('board:list',{group,token});else{list=null;renderBoard();}}
s.on('board:changed',()=>{if($('p2').classList.contains('on'))loadBoard();});
s.on('board:list',l=>{list=l;renderBoard();});
function renderBoard(){
  const box=$('plist');box.innerHTML='';
  const msg=t=>{const d=document.createElement('div');d.className='note';d.style.textAlign='center';d.textContent=t;box.appendChild(d);};
  if(!group)return msg(T('pickage'));
  if(!list||!list.length)return msg(T('nopost'));
  list.forEach(p=>{
    const d=document.createElement('div');d.className='post';
    const t=document.createElement('div');t.textContent=p.text;d.appendChild(t);
    const m=document.createElement('small');m.textContent=fn(p.fav)+' · '+Math.max(1,Math.round((Date.now()-p.t)/60000))+' '+T('min');d.appendChild(m);
    const b=document.createElement('button');
    if(p.mine){b.className='g';b.textContent=T('del');b.onclick=()=>s.emit('board:del',{id:p.id,token});}
    else{b.textContent=T('reqbtn');b.onclick=()=>s.emit('board:connect',p.id);}
    d.appendChild(b);box.appendChild(d);});
}
$('post').onclick=()=>{$('perr').textContent='';
  if(!group)return alert(T('need_age'));
  if(!$('agree').checked)return alert(T('need_agree'));
  const text=$('ptxt').value.trim();if(!text)return;
  s.emit('board:post',{group,token,fav:$('fav').value,text});$('ptxt').value='';};

try{const p=JSON.parse(sessionStorage.p||'null');if(p){$('agree').checked=!!p.agree;if(p.favMode)$('favMode').value=p.favMode;
  if(p.group){const b=document.querySelector('#grp button[data-v="'+p.group+'"]');if(b){b.classList.add('on');group=p.group;}}}}catch(e){}
applyLang();
if(JSON.parse(sessionStorage.p||'null')?.fav)$('fav').value=JSON.parse(sessionStorage.p).fav;
ui('idle');
</script></body></html>
`;
const TERMS = String.raw`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Terms</title>
<style>:root{color-scheme:light dark}body{font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;max-width:640px;margin:0 auto;padding:20px 16px;line-height:1.7}h1{font-size:20px}h2{font-size:15px;margin-top:22px}.en{display:none}</style></head><body>
<div class="ko">
<h1>이용약관 및 안내</h1>
<p style="font-size:13px;opacity:.7">※ 서비스 운영자가 실제 상황에 맞게 수정하고, 공개 전 법률 전문가의 검토를 받아야 하는 초안입니다.</p>
<h2>1. 익명 서비스</h2><p>이 서비스는 회원가입 없이 익명으로 이용합니다. 대화 내용은 서버에 저장되지 않고 상대에게 전달하는 데에만 쓰입니다. 다만 접속 제한을 위한 IP 등 최소한의 운영 정보는 일시적으로 처리될 수 있습니다.</p>
<h2>2. 연령대</h2><p>연령대(성인/미성년자)는 이용자가 직접 선택하며, 서비스는 이를 확인하지 못합니다. 대화 연결과 게시판은 같은 연령대끼리만 이루어지니 반드시 사실대로 선택해주세요. 연령대를 속이는 행위는 금지됩니다.</p>
<h2>3. 게시판과 연결 요청</h2><p>게시판의 글은 같은 연령대에게만 보이고 3시간 뒤 사라집니다. 연결 요청은 글쓴이가 수락해야만 대화가 시작됩니다.</p>
<h2>4. 금지 행위</h2><p>욕설·혐오·괴롭힘, 성적인 대화 요구, 만남 요구, 개인정보(실명, 연락처, SNS, 학교, 위치 등) 요구 또는 공유, 광고·사기·불법 행위, 타인 사칭, 서비스 방해 행위.</p>
<h2>5. 제재</h2><p>부적절한 표현이나 연락처 공유 시도는 자동으로 차단되고, 경고가 누적되면 이용이 제한됩니다. 서로 다른 여러 이용자에게 신고가 접수되면 일정 기간 이용이 제한될 수 있습니다.</p>
<h2>6. 안전 수칙</h2><p>낯선 사람에게 개인정보를 알려주지 마세요. 불편하거나 위험하다고 느끼면 즉시 신고하고 나가세요. 상대가 만남이나 사진을 요구하면 대화를 멈추고 보호자나 신뢰할 수 있는 어른, 또는 경찰(112)·청소년 상담(1388)에 알려주세요.</p>
<h2>7. 책임</h2><p>이용자 간 대화는 이용자 본인의 책임입니다. 서비스는 상대의 신원이나 발언을 보증하지 않으며, 팬이 만든 비공식 서비스입니다.</p>
</div>
<div class="en">
<h1>Terms and Notice</h1>
<p style="font-size:13px;opacity:.7">Draft: the operator should adapt it and have it reviewed by a legal professional before launch.</p>
<h2>1. Anonymous service</h2><p>No sign-up is required. Chat content is not stored on the server and is only relayed to your partner. Minimal operational data such as IP addresses for access limits may be processed temporarily.</p>
<h2>2. Age groups</h2><p>You choose your age group (adult / minor) yourself and the service cannot verify it. Chats and the board only connect people within the same group, so please answer truthfully. Lying about your age is prohibited.</p>
<h2>3. Board and connect requests</h2><p>Board posts are visible only within your age group and disappear after 3 hours. A chat starts only if the author accepts your request.</p>
<h2>4. Prohibited</h2><p>Abuse, hate, harassment, sexual talk, requests to meet, asking for or sharing personal information (real name, contact, SNS, school, location), ads, scams, illegal acts, impersonation, and disrupting the service.</p>
<h2>5. Sanctions</h2><p>Inappropriate language and contact sharing are blocked automatically, and repeated warnings lead to a restriction. Reports from several different users can also lead to a restriction.</p>
<h2>6. Safety</h2><p>Never share personal information with strangers. Report and leave if you feel uncomfortable. If someone asks to meet or for photos, stop and tell a guardian or trusted adult.</p>
<h2>7. Responsibility</h2><p>You are responsible for your own conversations. The service does not guarantee anyone's identity or statements. It is an unofficial fan-made service.</p>
</div>
<script>if(new URLSearchParams(location.search).get('lang')==='en'){document.querySelector('.ko').style.display='none';document.querySelector('.en').style.display='block';}</script>
</body></html>
`;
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
