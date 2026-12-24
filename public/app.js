{
const $=i=>document.getElementById(i),NS='http://www.w3.org/2000/svg';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const idOf=k=>'u'+k.codePointAt(0).toString(16);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};

/* ---------- romaji ---------- */
const RO={};
'a i u e o|ka ki ku ke ko|sa shi su se so|ta chi tsu te to|na ni nu ne no|ha hi fu he ho|ma mi mu me mo|ra ri ru re ro|ga gi gu ge go|za ji zu ze zo|da ji zu de do|ba bi bu be bo|pa pi pu pe po'.split('|').forEach((r,i)=>r.split(' ').forEach((x,j)=>RO['あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもらりるれろがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ'[i*5+j]]=x));
Object.assign(RO,{や:'ya',ゆ:'yu',よ:'yo',わ:'wa',を:'o',ん:'n'});
const hira=s=>s.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
function romaji(s){
  let o='',dbl=false;s=hira(s);
  for(let i=0;i<s.length;i++){
    const c=s[i],y={ゃ:'a',ゅ:'u',ょ:'o'}[s[i+1]];
    if(c==='っ'){dbl=true;continue}
    let r=RO[c]??c;
    if(y&&RO[c]){r=r.slice(0,-1);r+=(/(sh|ch|j)$/.test(r)?'':'y')+y;i++}
    if(dbl){r=(r.startsWith('ch')?'t':r[0])+r;dbl=false}
    if(c==='ん'&&/[あいうえおやゆよ]/.test(s[i+1]||''))r="n'";
    o+=r;
  }
  return o;
}

/* ---------- keadaan ---------- */
let D=[],by={},cur=null,mode='contoh',step=0,miss=0,tries=0,done=false,busy=false,shown=false,cmp=false,ink=[],play=null,ses=null;
let prog=load('kanji-prog',{}),slow=load('kanji-slow',false),rom=load('kanji-romaji',true),store=null;
const lap=$('lap'),papan=$('papan');
const st=k=>prog[idOf(k)]?.s||0;
const hide=()=>mode==='ingat'&&!done&&!shown;

function el(cls,d){const p=document.createElementNS(NS,'path');p.setAttribute('class',cls);p.setAttribute('d',d);lap.append(p);return p}
function num(i){
  const p=document.createElementNS(NS,'path');p.setAttribute('d',cur.strokes[i]);
  const a=p.getPointAtLength(0),b=p.getPointAtLength(9),l=Math.hypot(b.x-a.x,b.y-a.y)||1;
  const t=document.createElementNS(NS,'text');
  t.setAttribute('x',Math.max(4,Math.min(105,a.x-(b.x-a.x)/l*6)));t.setAttribute('y',Math.max(6,Math.min(107,a.y-(b.y-a.y)/l*6+2)));
  t.textContent=i+1;lap.append(t);
}
function dot(i){const p=el('p',cur.strokes[i]),a=p.getPointAtLength(0);p.remove();const c=document.createElementNS(NS,'circle');c.setAttribute('cx',a.x);c.setAttribute('cy',a.y);c.setAttribute('r',2.6);lap.append(c)}
function say(t,bad){$('pesan').textContent=t;$('pesan').classList.toggle('bad',!!bad)}

/* ---------- papan ---------- */
function draw(){
  lap.replaceChildren();
  const S=cur.strokes,n=S.length;
  papan.classList.toggle('tulis',mode!=='contoh'&&!done);
  if(mode==='bebas'){if(cmp)S.forEach(d=>el('p',d));ink.forEach(d=>el('u',d));return}
  if(mode!=='ingat'||shown)S.forEach(d=>el('p',d));
  for(let i=0;i<step;i++)el(mode==='contoh'&&i===step-1&&step<n?'r':'t',S[i]);
  if(mode==='contoh')for(let i=0;i<step;i++)num(i);
  if(mode==='jiplak'&&!done){dot(step);num(step)}
}
function stop(){if(play){play.on=false;play.a?.cancel();play=null}}
function trace(i,cls,ms){ // menggambar satu goresan
  const p=el(cls,cur.strokes[i]),L=p.getTotalLength();
  p.style.strokeDasharray=L+' '+(L+9);
  return p.animate([{strokeDashoffset:L},{strokeDashoffset:0}],{duration:ms,easing:'ease-in-out',fill:'both'});
}
function run(){
  stop();const me=play={on:true};
  if(step>=cur.strokes.length)step=0;
  const next=()=>{
    if(!me.on)return;
    if(step>=cur.strokes.length){play=null;draw();tools();strip();say(cur.strokes.length+' goresan. Sekarang coba jiplak.');return}
    draw();lap.querySelectorAll('.r').forEach(x=>x.setAttribute('class','t'));num(step);say('Goresan '+(step+1)+' dari '+cur.strokes.length);
    const p=document.createElementNS(NS,'path');p.setAttribute('d',cur.strokes[step]);
    me.a=trace(step,'r',(260+p.getTotalLength()*7)*(slow?2.2:1));
    me.a.onfinish=()=>{if(!me.on)return;step++;strip();setTimeout(next,slow?450:160)};
  };
  tools();next();
}
function go(i){stop();step=Math.max(0,Math.min(cur.strokes.length,i));draw();tools();strip();say('Goresan '+step+' dari '+cur.strokes.length)}

function tools(){
  const b=(id,t,c='',dis='')=>`<button id="${id}" class="${c}" ${dis?'disabled':''}>${t}</button>`,n=cur.strokes.length;let h='';
  if(mode==='contoh')h=b('aPlay',play?'Jeda':'Putar','main')+b('aBack','Mundur','',step<1)+b('aFwd','Maju','',step>=n)+`<label class="opt"><input type="checkbox" id="aSlow" ${slow?'checked':''}>Pelan</label>`;
  else if(mode==='bebas')h=b('aUndo','Batalkan','',!ink.length)+b('aClear','Hapus semua','',!ink.length)+b('aCmp',cmp?'Sembunyikan contoh':'Bandingkan');
  else if(done)h=(ses?b('aNext',ses.i+1<ses.q.length?'Lanjut':'Lihat hasil','main'):b('aNext','Kanji berikutnya','main')+(mode==='jiplak'?b('aMem','Tulis dari ingatan'):''))+b('aClear','Tulis lagi');
  else h=b('aHint','Beri petunjuk')+b('aUndo','Batalkan','',!step)+b('aClear','Hapus semua','',!step)+(mode==='ingat'?b('aShow','Lihat jawaban'):'');
  $('alat').innerHTML=h;
}
$('alat').onclick=e=>{
  const a=e.target.id;
  if(a==='aPlay'){if(play){stop();draw();tools()}else run()}
  if(a==='aBack')go(step-1);
  if(a==='aFwd')go(step+1);
  if(a==='aUndo'){if(mode==='bebas')ink.pop();else step--;draw();tools()}
  if(a==='aClear'){if(mode==='bebas'){ink=[];draw();tools()}else setMode(mode)}
  if(a==='aCmp'){cmp=!cmp;draw();tools()}
  if(a==='aHint'){miss++;hint()}
  if(a==='aMem')setMode('ingat');
  if(a==='aShow'){shown=true;miss=99;if(ses)ses.bad.add(cur.k);draw();card();say('Ikuti bentuknya sekali, lalu lanjut.');if(!done)hint()}
  if(a==='aNext'){if(ses)sesNext();else move(1)}
};
$('alat').onchange=e=>{if(e.target.id==='aSlow'){slow=e.target.checked;save('kanji-slow',slow)}};
function hint(){
  if(busy||done)return;busy=true;const k=cur,s=step,m=mode;dot(s);
  const a=trace(s,'r',700*(slow?2:1));
  const end=()=>{busy=false;if(cur===k&&step===s&&mode===m&&!pts)draw()};
  a.onfinish=()=>setTimeout(end,350);a.oncancel=end;
}

/* ---------- memeriksa goresan ---------- */
const N=24;
function resample(P){
  const c=[0];for(let i=1;i<P.length;i++)c.push(c[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const L=c.at(-1),o=[];let j=0;
  for(let i=0;i<N;i++){const t=L*i/(N-1);while(j<P.length-2&&c[j+1]<t)j++;const f=(t-c[j])/((c[j+1]-c[j])||1);o.push([P[j][0]+(P[j+1][0]-P[j][0])*f,P[j][1]+(P[j+1][1]-P[j][1])*f])}
  return{p:o,L};
}
const cache={};
function target(k,i){
  return cache[k.k+i]??=(()=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',k.strokes[i]);const L=p.getTotalLength();return{L,p:Array.from({length:N},(_,j)=>{const a=p.getPointAtLength(L*j/(N-1));return[a.x,a.y]})}})();
}
const dist=(a,b)=>a.reduce((s,q,i)=>s+Math.hypot(q[0]-b[i][0],q[1]-b[i][1]),0)/N;
function shape(a,b){const c=x=>x.reduce((s,q)=>[s[0]+q[0]/N,s[1]+q[1]/N],[0,0]),A=c(a),B=c(b);return dist(a.map(q=>[q[0]-A[0],q[1]-A[1]]),b.map(q=>[q[0]-B[0],q[1]-B[1]]))}
function check(P,k,i,free){
  const u=resample(P),t=target(k,i),max=free?17:12,d=dist(u.p,t.p),rev=dist([...u.p].reverse(),t.p);
  if(rev+2.5<d&&rev<max)return'Arahnya terbalik. Mulai dari ujung yang lain.';
  for(let j=i+1;j<k.strokes.length;j++){const x=dist(u.p,target(k,j).p);if(x<d*.5&&x<9&&d>7)return`Itu goresan ke-${j+1}. Tulis goresan ke-${i+1} dulu.`}
  if(d>max)return'Letaknya belum pas. Coba lagi.';
  if(u.L<t.L*.5-2)return'Terlalu pendek. Tarik lebih panjang.';
  if(u.L>t.L*1.7+8)return'Terlalu panjang. Goresan ini lebih pendek.';
  if(shape(u.p,t.p)>Math.max(5,Math.min(free?11:9,t.L*.22)))return'Bentuknya belum pas. Perhatikan arah dan lengkungannya.';
  return'';
}
let pts=null,live=null,pid=null;
const at=e=>{const r=papan.getBoundingClientRect();return[(e.clientX-r.left)/r.width*109,(e.clientY-r.top)/r.height*109]};
const dOf=P=>'M'+P.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L');
papan.onpointerdown=e=>{
  if(mode==='contoh'||done||pts||e.button)return;
  e.preventDefault();pid=e.pointerId;try{papan.setPointerCapture(pid)}catch{}
  pts=[at(e)];live=el('u',dOf(pts)+'l.01,0');
};
papan.onpointermove=e=>{if(!pts||e.pointerId!==pid)return;const q=at(e),l=pts.at(-1);if(Math.hypot(q[0]-l[0],q[1]-l[1])<.6)return;pts.push(q);live.setAttribute('d',dOf(pts))};
papan.onpointercancel=e=>{if(e.pointerId===pid){pts=null;live?.remove()}};
papan.onpointerup=e=>{
  if(!pts||e.pointerId!==pid)return;
  const P=pts,line=live;pts=null;
  if(mode==='bebas'){ink.push(dOf(P)+(P.length<2?'l.01,0':''));tools();return}
  if(P.length<2){line.remove();return}
  const err=check(P,cur,step,mode==='ingat'&&!shown);
  if(err){
    miss++;tries++;line.setAttribute('class','x');setTimeout(()=>line.remove(),700);say(err,true);
    if(tries>=2)hint();
    return;
  }
  step++;tries=0;
  if(step===cur.strokes.length)finish();else{draw();tools();say('Goresan '+step+' dari '+cur.strokes.length)}
};
function finish(){
  done=true;const mem=mode==='ingat',ok=mem&&miss<=1;
  if(ses&&!ok)ses.bad.add(cur.k);
  if(!ses||!ses.saved.has(cur.k))record(ok?2:1);
  draw();tools();
  say(shown?'Selesai dengan contoh. Kanji ini akan perlu diulang.':miss===0?'Tepat, tanpa salah.':miss+' kali salah atau dibantu.'+(mem&&!ok?' Coba ulang nanti.':''));
  if(mem)card();
}

/* ---------- kemajuan ---------- */
function touchStreak(){
  const today=new Date().toISOString().slice(0,10);
  const s=load('kanji-streak',{count:0,lastDate:''});
  if(s.lastDate===today)return s;
  const yest=new Date(Date.now()-864e5).toISOString().slice(0,10);
  s.count=s.lastDate===yest?s.count+1:1;
  s.lastDate=today;
  save('kanji-streak',s);
  if(sb&&sbUser){
    sb.from('profiles').update({streak_count:s.count,streak_last_date:s.lastDate}).eq('id',sbUser.id).then(()=>{},()=>{});
  }
  return s;
}
function record(s){
  const i=idOf(cur.k),o=prog[i]||{s:0,n:0};
  // jiplak tidak menurunkan status hafal; gagal dari ingatan menurunkannya
  prog[i]={s:mode==='ingat'?s:Math.max(o.s,s),n:o.n+1,t:Date.now()};
  touchStreak();
  ses?.saved.add(cur.k);save('kanji-prog',prog);push(i);stat();mark(cur.k);
  window.KanjiApp?.emitSync?.();
}
const queue={};
const ADMIN_EMAIL='sinergipresisi.2026@gmail.com';
const AVATARS=['🦊','🐱','🐼','🥷','🌸','🍙','🗻','🐉','🦉','🐸','🐙','⭐'];
let sb=null,sbUser=null,sbBlocked=false,sbProfile={display_name:'',avatar:'🦊',target_level:'N5 & N4'};
const isAdmin=()=>sbUser?.email===ADMIN_EMAIL;
async function push(i){
  if(!sb||!sbUser)return;
  if(queue[i]){queue[i]=2;return}
  queue[i]=1;
  try{
    const item=prog[i];
    if(item){
      const {error}=await sb.from('kanji_progress').upsert({
        user_id:sbUser.id,
        kanji_id:i,
        s:item.s,
        n:item.n,
        t:item.t,
        updated_at:new Date().toISOString()
      },{onConflict:'user_id,kanji_id'});
      if(error)console.error('Supabase push error:',error);
    }
  }catch{}
  const again=queue[i]===2;delete queue[i];if(again)push(i);
}
function isLocked(v){
  if(v==='admin')return !isAdmin();
  if(v==='dashboard'||v==='panduan'||v==='ulasan'||v==='peringkat')return false;
  return !sbUser || sbBlocked;
}
function renderAvatarGrid(curAv){
  const grid=$('profAvatarGrid'),prev=$('profAvatarPreview');
  if(prev)prev.textContent=curAv;
  if(!grid)return;
  grid.innerHTML=AVATARS.map(a=>`<button type="button" class="avatar-opt" data-av="${a}" aria-pressed="${a===curAv}">${a}</button>`).join('');
}
function updateAuthUI(){
  const av=sbProfile.avatar||'🦊';
  const name=sbProfile.display_name||(sbUser?.email?sbUser.email.split('@')[0]:'Akun');
  const label=sbUser?(av+' '+name):'👤 Masuk';
  const title=sbUser?('Profil: '+name+' ('+(sbUser.email||sbUser.id)+')'):'Masuk atau daftar untuk simpan progres';
  ['authBtn','authBtnMob'].forEach(id=>{
    const b=$(id);
    if(!b)return;
    b.textContent=id==='authBtnMob'?(sbUser?av:'👤'):label;
    b.title=title;
  });
  document.querySelectorAll('#sideNav button').forEach(b=>{
    b.classList.toggle('locked',isLocked(b.dataset.view));
  });
  const admBtn=$('adminNavBtn');
  if(admBtn)admBtn.hidden=!isAdmin();
  const badge=$('dashAuthBadge'),startBtn=$('startLearnBtn'),dashAuth=$('dashAuthBtn');
  if(badge){
    badge.textContent=sbBlocked?'🚫 Akun dinonaktifkan oleh admin':(sbUser?(`✓ ${av} ${name} · Target ${sbProfile.target_level||'N5 & N4'}`):'🔒 Belum masuk');
    badge.classList.toggle('ok',!!sbUser&&!sbBlocked);
  }
  if(startBtn)startBtn.textContent=sbBlocked?'🚫 Akun Dinonaktifkan':(sbUser?'✏️ Mulai Belajar':'🔒 Masuk untuk Mulai Belajar');
  if(dashAuth)dashAuth.hidden=!!sbUser;
  const out=$('authOutBox'),frm=$('authForm');
  if(out&&frm){
    out.hidden=!sbUser;
    frm.hidden=!!sbUser;
    if(sbUser){
      if($('authUserEmail'))$('authUserEmail').textContent=sbUser.email||sbUser.id;
      if($('profName'))$('profName').value=name;
      if($('profTarget'))$('profTarget').value=sbProfile.target_level||'N5 & N4';
      renderAvatarGrid(av);
    }
  }
}
async function syncFromSupabase(){
  if(!sb||!sbUser)return;
  try{
    const {data:prof}=await sb.from('profiles').select('display_name,avatar,target_level,is_blocked,streak_count,streak_last_date').eq('id',sbUser.id).maybeSingle();
    sbBlocked=!!prof?.is_blocked;
    const defName=(sbUser.email||'user').split('@')[0];
    sbProfile={
      display_name:prof?.display_name||defName,
      avatar:prof?.avatar||'🦊',
      target_level:prof?.target_level||'N5 & N4'
    };
    const locSt=load('kanji-streak',{count:0,lastDate:''});
    if(!prof){
      await sb.from('profiles').upsert({
        id:sbUser.id,
        email:sbUser.email||'',
        display_name:sbProfile.display_name,
        avatar:sbProfile.avatar,
        target_level:sbProfile.target_level,
        role:isAdmin()?'admin':'user',
        streak_count:locSt.count||0,
        streak_last_date:locSt.lastDate||null
      },{onConflict:'id'});
    }else{
      const rDate=prof.streak_last_date||'',rCnt=Number(prof.streak_count)||0;
      if(rDate>locSt.lastDate||(rDate===locSt.lastDate&&rCnt>locSt.count)){
        save('kanji-streak',{count:rCnt,lastDate:rDate});
      }else if(locSt.lastDate>rDate||(locSt.lastDate===rDate&&locSt.count>rCnt)){
        await sb.from('profiles').update({streak_count:locSt.count,streak_last_date:locSt.lastDate}).eq('id',sbUser.id);
      }
    }
    updateAuthUI();
    if(sbBlocked){if(isLocked(curView))showView('dashboard');return;}
    const {data,error}=await sb.from('kanji_progress').select('kanji_id,s,n,t').eq('user_id',sbUser.id);
    if(error||!Array.isArray(data))return;
    const seen={};let ch=false;
    data.forEach(r=>{
      if(!r||!Number.isFinite(Number(r.t)))return;
      const rt=Number(r.t);
      seen[r.kanji_id]=rt;
      if(rt>(prog[r.kanji_id]?.t||0)){
        prog[r.kanji_id]={s:+r.s||0,n:+r.n||0,t:rt};
        ch=true;
      }
    });
    if(ch){save('kanji-prog',prog);stat();list();window.KanjiApp?.emitSync?.();}
    const toUpload=Object.keys(prog).filter(i=>prog[i].t>(seen[i]||0));
    if(toUpload.length){
      const rows=toUpload.map(i=>({user_id:sbUser.id,kanji_id:i,s:prog[i].s,n:prog[i].n,t:prog[i].t,updated_at:new Date().toISOString()}));
      await sb.from('kanji_progress').upsert(rows,{onConflict:'user_id,kanji_id'});
    }
  }catch{}
}
async function sync(){
  const cfg=window.SUPABASE_CONFIG;
  if(!cfg?.url||!cfg?.anonKey||!window.supabase?.createClient){updateAuthUI();return;}
  try{
    sb=window.supabase.createClient(cfg.url,cfg.anonKey);
    const {data:{session}}=await sb.auth.getSession();
    sbUser=session?.user||null;
    updateAuthUI();
    if(sbUser)await syncFromSupabase();
    sb.auth.onAuthStateChange(async(_ev,newSession)=>{
      sbUser=newSession?.user||null;
      updateAuthUI();
      if(sbUser)await syncFromSupabase();
      else if(isLocked(curView))showView('dashboard');
    });
  }catch{updateAuthUI();}
}
function stat(){const v=D.map(x=>st(x.k));$('stat').textContent=`${v.filter(x=>x===2).length} dari ${D.length} kanji hafal`}

/* ---------- kartu ---------- */
let voice=null;
const synth=window.speechSynthesis;
const findVoice=()=>{const v=synth?.getVoices().find(x=>/^ja/i.test(x.lang));if(v&&!voice){voice=v;if(cur&&!$('kerja').hidden)card()}};
const yomi=(s,cls)=>s?s.split('・').map(x=>`<span class="ja">${esc(x.replace('.','・'))}</span> <span class="rm">${esc(romaji(x.replace('.','')))}</span>`).join(', '):'tidak ada';
function card(){
  const c=cur,x=hide(),S=st(c.k);
  $('kartu').innerHTML=(ses?`<p class="ket">Sesi latihan: ${ses.i+1} dari ${ses.q.length}</p><div id="maju"><div style="width:${(ses.i+(done?1:0))/ses.q.length*100}%"></div></div>`:'')+
  `<div class="atas"><div><p class="ket">${c.level}, ${esc(c.group.toLowerCase())}${x?'':`, ${c.strokes.length} goresan`}${S===2?', hafal':''}</p><h2>${esc(c.arti)}</h2></div>
  <div class="bar">${ses?'':'<button id="prev" aria-label="Kanji sebelumnya">‹</button><button id="next" aria-label="Kanji berikutnya">›</button>'}</div></div>
  <dl class="baca"><dt>Bacaan Jepang (kun)</dt><dd>${yomi(c.kun)}</dd><dt>Bacaan Tionghoa (on)</dt><dd>${yomi(c.on)}</dd></dl>
  <h3>Dipakai dalam kata</h3>
  <ul id="kata">${c.words.map(([w,r,a],i)=>`<li><div class="ja"><b lang="ja">${[...w].map(q=>q===c.k?`<i>${x?'〇':q}</i>`:esc(q)).join('')}</b></div><div><span class="ja" lang="ja">${esc(r)}</span> <span class="rm">${esc(romaji(r))}</span><br>${esc(a)}</div>${voice?`<button data-say="${i}" aria-label="Dengarkan ${esc(r)}"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/></svg></button>`:''}</li>`).join('')}</ul>
  <label class="opt"><input type="checkbox" id="rom" ${rom?'checked':''}>Tampilkan romaji</label>`+
  (x?'':`<h3 style="margin-top:14px">Urutan goresan</h3><div id="urut"></div>`)+
  (ses?'<div class="bar" style="margin-top:20px"><button id="quit">Akhiri sesi</button></div>':'');
  $('kartu').classList.toggle('norm',!rom);
  if(!x)$('urut').innerHTML=c.strokes.map((d,i)=>`<button data-i="${i+1}" aria-label="Goresan ${i+1}"><svg class="k" viewBox="0 0 109 109"><path d="${c.strokes.slice(0,i).join('')||'M0,0'}"/><path class="r" d="${d}"/></svg></button>`).join('');
  strip();
}
function strip(){$('urut')?.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',mode==='contoh'&&i===step-1))}
$('kartu').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='prev')move(-1);if(b.id==='next')move(1);if(b.id==='quit')sesEnd();
  if(b.dataset.i){if(mode!=='contoh'&&!ses)setMode('contoh',true);if(mode==='contoh')go(+b.dataset.i)}
  if(b.dataset.say){const u=new SpeechSynthesisUtterance(cur.words[b.dataset.say][1]);u.lang='ja-JP';u.voice=voice;u.rate=.85;synth.cancel();synth.speak(u)}
};
$('kartu').onchange=e=>{if(e.target.id==='rom'){rom=e.target.checked;save('kanji-romaji',rom);$('kartu').classList.toggle('norm',!rom)}};

/* ---------- mode dan navigasi ---------- */
const MODES={contoh:'Contoh',jiplak:'Jiplak',ingat:'Ingatan',bebas:'Bebas'};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function setMode(m,quiet){
  stop();mode=m;step=miss=tries=0;done=shown=cmp=busy=false;pts=null;ink=[];
  $('tabs').innerHTML=ses?'':Object.entries(MODES).map(([k,t])=>`<button data-m="${k}" aria-pressed="${k===m}">${t}</button>`).join('');
  draw();card();tools();
  if(m==='contoh'){if(quiet)return;if(calm)go(cur.strokes.length);else run()}
  else say({jiplak:'Mulai dari titik merah dan ikuti garisnya.',ingat:'Tulis kanjinya tanpa contoh.',bebas:'Tulis sesuka Anda, lalu bandingkan.'}[m]);
}
$('tabs').onclick=e=>{const m=e.target.dataset.m;if(m)setMode(m)};
function open(k){
  const old=cur;cur=by[k];$('hasil').hidden=true;$('kerja').hidden=false;
  save('kanji-last',k);if(old)mark(old.k);mark(k);
  setMode(ses?'ingat':mode);
}
const pool=()=>{const v=shownList();return v.some(x=>x===cur)?v:D};
function move(n){const p=pool(),i=p.indexOf(cur);const k=p[(i+n+p.length)%p.length].k;open(k);if(curView==='latihan')history.replaceState(null,'','#latihan/'+idOf(k))}
const top=()=>$('meja').scrollIntoView({behavior:calm?'auto':'smooth'});
function parseHash(){
  const raw=location.hash.replace(/^#/,'');
  if(!raw)return {view:'dashboard',kanji:null};
  if(raw.startsWith('latihan/')){
    const id=raw.slice(8);
    return {view:'latihan',kanji:D.find(x=>idOf(x.k)===id)?.k||null};
  }
  if(['dashboard','latihan','kartu','sesi','daftar','statistik','panduan','ulasan','peringkat','admin'].includes(raw))return {view:raw,kanji:null};
  const k=D.find(x=>idOf(x.k)===raw)?.k;
  return {view:k?'latihan':'dashboard',kanji:k||null};
}
function route(){
  const r=parseHash();
  if(r.kanji&&(by[r.kanji]!==cur||ses)){ses=null;open(r.kanji)}
  if(r.view!==curView)showView(r.view,true);
}
addEventListener('hashchange',route);
addEventListener('keydown',e=>{
  if(!cur||ses||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT/.test(e.target.tagName))return;
  if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1);
});

/* ---------- sesi ---------- */
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function sesStart(q){ses={q:q.map(x=>x.k??x),i:0,bad:new Set,saved:new Set};open(ses.q[0]);top()}
$('sGo').onclick=()=>{
  const s=$('sSrc').value;
  let p;
  if(s==='srs'){
    p=[...D].sort((a,b)=>{
      const sa=st(a.k)===2?1:0,sb=st(b.k)===2?1:0;
      if(sa!==sb)return sa-sb;
      return (prog[idOf(a.k)]?.t||0)-(prog[idOf(b.k)]?.t||0);
    });
    sesStart(p.slice(0,+$('sN').value));
    showView('latihan');
    return;
  }
  p=D.filter(x=>s==='all'||x.level===s||(s==='group'&&x.group===cur.group&&x.level===cur.level)||(s==='ulang'&&st(x.k)===1));
  if(!p.length){ses=null;$('kerja').hidden=true;$('hasil').hidden=false;$('hasil').innerHTML='<h2>Belum ada yang perlu diulang</h2><p>Kanji yang pernah ditulis tetapi belum hafal akan muncul di sini.</p><div class="bar"><button class="main" id="back">Kembali belajar</button></div>';stop();showView('latihan');return}
  sesStart(mix(p).slice(0,+$('sN').value));
  showView('latihan');
};
function sesNext(){ses.i++;if(ses.i<ses.q.length)open(ses.q[ses.i]);else sesEnd()}
function sesEnd(){
  stop();const s=ses,did=s.q.filter(k=>s.saved.has(k)),bad=s.q.filter(k=>s.bad.has(k)),ok=did.filter(k=>!s.bad.has(k)).length;ses=null;
  if(!did.length&&!bad.length){setMode('contoh');return}
  $('kerja').hidden=true;$('hasil').hidden=false;
  $('hasil').innerHTML=`<h2>${ok} dari ${new Set([...did,...bad]).size} benar</h2><p>${bad.length?'Yang perlu diulang:':'Semua kanji di sesi ini ditulis dengan benar.'}</p><div class="petak" style="margin:14px 0">${bad.map(k=>tile(by[k])).join('')}</div><div class="bar">${bad.length?'<button class="main" id="again">Ulangi yang salah</button>':''}<button id="back" class="${bad.length?'':'main'}">Kembali belajar</button></div>`;
  $('hasil').onclick=e=>{if(e.target.id==='again')sesStart(mix(bad));if(e.target.id==='back')back();if(e.target.closest('a'))pick(e)};
  list();
}
function back(){mode='contoh';open(cur.k)}
$('hasil').onclick=e=>{if(e.target.id==='back')back()};

/* ---------- daftar ---------- */
const tile=x=>`<a href="#${idOf(x.k)}" data-k="${x.k}" class="s${st(x.k)}" aria-label="${x.k}, ${esc(x.arti)}" aria-current="${x===cur}"><svg class="k" viewBox="0 0 109 109"><path d="${x.strokes.join('')}"/></svg>${esc(x.arti.split(';')[0])}</a>`;
function shownList(){
  const q=$('cari').value.trim().toLowerCase(),l=$('lv').value,s=$('stt').value;
  return D.filter(x=>(!l||x.level===l)&&(s===''||st(x.k)===+s)&&(!q||x.find.includes(q)||x.find.includes(hira(q))));
}
function list(){
  const v=shownList(),g={};v.forEach(x=>(g[x.level+' '+x.group]??=[]).push(x));
  $('grid').innerHTML=Object.values(g).map(a=>`<section class="tema"><h3>${esc(a[0].group)} <span>${a[0].level}, ${a.length} kanji</span></h3><div class="petak">${a.map(tile).join('')}</div></section>`).join('');
  $('kosong').hidden=v.length>0;
}
function mark(k){const a=$('grid').querySelector(`[data-k="${k}"]`);if(a){a.className='s'+st(k);a.setAttribute('aria-current',cur?.k===k)}}
function pick(e){const a=e.target.closest('a');if(!a)return;e.preventDefault();ses=null;open(a.dataset.k);showView('latihan');window.scrollTo({top:0,behavior:calm?'auto':'smooth'})}
$('grid').onclick=pick;
$('cari').oninput=$('lv').onchange=$('stt').onchange=list;

/* ---------- navigasi tampilan & tema ---------- */
let curView='dashboard';
const viewCbs=[];
function showView(v,fromHash=false){
  if(isLocked(v)){
    if(!fromHash)openAuthModal('Silakan masuk terlebih dahulu di Dashboard untuk membuka menu ini.');
    v='dashboard';
    fromHash=false;
  }
  curView=v;
  document.querySelectorAll('.view').forEach(el=>{el.hidden=el.dataset.view!==v});
  document.querySelectorAll('[data-view]').forEach(b=>{
    if(b.tagName==='BUTTON')b.setAttribute('aria-current',b.dataset.view===v?'page':'false');
  });
  if(!fromHash){
    const targetHash=v==='latihan'&&cur?'#latihan/'+idOf(cur.k):'#'+v;
    if(location.hash!==targetHash)history.replaceState(null,'',targetHash);
  }
  window.scrollTo({top:0,behavior:'auto'});
  viewCbs.forEach(fn=>fn(v));
}
const shell=document.querySelector('.app-shell'),sideToggle=$('sideToggle'),mobMenuBtn=$('mobMenuBtn'),sideBackdrop=$('sideBackdrop');
function closeMobDrawer(){
  if(shell)shell.classList.remove('mob-open');
  if(sideBackdrop)sideBackdrop.hidden=true;
}
document.querySelectorAll('#sideNav button').forEach(b=>{
  b.onclick=()=>{closeMobDrawer();showView(b.dataset.view)};
});
if(mobMenuBtn&&shell){
  mobMenuBtn.onclick=()=>{
    const open=!shell.classList.contains('mob-open');
    shell.classList.toggle('mob-open',open);
    if(sideBackdrop)sideBackdrop.hidden=!open;
  };
}
if(sideBackdrop)sideBackdrop.onclick=closeMobDrawer;
if(shell&&sideToggle){
  const setCol=c=>{
    shell.classList.toggle('collapsed',c);
    sideToggle.setAttribute('aria-expanded',String(!c));
  };
  setCol(load('kanji-sidebar',false));
  sideToggle.onclick=()=>{
    if(matchMedia('(max-width:860px)').matches){closeMobDrawer();return;}
    const next=!shell.classList.contains('collapsed');
    save('kanji-sidebar',next);
    setCol(next);
  };
}

function applyTheme(t){
  const dark=(t??(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark';
  if(t)document.documentElement.dataset.theme=t;
  const b=$('themeBtn'),m=$('themeBtnMob');
  if(b){b.textContent=dark?'☀️ Terang':'🌙 Gelap';b.setAttribute('aria-pressed',dark)}
  if(m){m.textContent=dark?'☀️':'🌙';m.setAttribute('aria-pressed',dark)}
}
applyTheme(load('kanji-theme',null));
const toggleTheme=()=>{
  const curDark=(document.documentElement.dataset.theme??(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark';
  const next=curDark?'light':'dark';
  save('kanji-theme',next);
  applyTheme(next);
};
$('themeBtn').onclick=toggleTheme;
if($('themeBtnMob'))$('themeBtnMob').onclick=toggleTheme;

/* ---------- akun supabase ---------- */
function setAuthMsg(msg,bad=false){
  const m=$('authMsg');
  if(!m)return;
  m.textContent=msg;
  m.className=bad?'bad':'';
}
const openAuthModal=(msg='')=>{
  setAuthMsg(msg);
  if(!sb)$('authMsg').textContent='Isi url & anonKey di public/supabase-config.js untuk mengaktifkan login.';
  $('authModal').showModal();
};
$('authBtn').onclick=()=>openAuthModal();
if($('authBtnMob'))$('authBtnMob').onclick=()=>openAuthModal();
if($('dashAuthBtn'))$('dashAuthBtn').onclick=()=>openAuthModal();
if($('startLearnBtn'))$('startLearnBtn').onclick=()=>{
  if(sbUser)showView('latihan');
  else openAuthModal('Silakan masuk atau daftar terlebih dahulu untuk mulai belajar.');
};
$('authClose').onclick=()=>$('authModal').close();
$('authModal').onclick=e=>{if(e.target===$('authModal'))$('authModal').close()};
$('authLogin').onclick=async()=>{
  if(!sb){setAuthMsg('Konfigurasi Supabase belum diisi.',true);return;}
  const email=$('authEmail').value.trim(),password=$('authPass').value;
  if(!email||!password){setAuthMsg('Masukkan email dan kata sandi.',true);return;}
  setAuthMsg('Sedang masuk…');
  const {error}=await sb.auth.signInWithPassword({email,password});
  if(error){setAuthMsg(error.message,true);return;}
  setAuthMsg('Berhasil masuk! Progres disinkronkan.');
  setTimeout(()=>$('authModal').close(),600);
};
$('authSignup').onclick=async()=>{
  if(!sb){setAuthMsg('Konfigurasi Supabase belum diisi.',true);return;}
  const email=$('authEmail').value.trim(),password=$('authPass').value;
  if(!email||password.length<6){setAuthMsg('Gunakan email valid dan sandi minimal 6 karakter.',true);return;}
  setAuthMsg('Mendaftarkan akun…');
  const {data,error}=await sb.auth.signUp({email,password});
  if(error){setAuthMsg(error.message,true);return;}
  if(data.session){
    setAuthMsg('Akun dibuat & langsung masuk!');
    setTimeout(()=>$('authModal').close(),600);
  }else{
    setAuthMsg('Akun dibuat! Cek email Anda untuk verifikasi lalu masuk.');
  }
};
$('authLogout').onclick=async()=>{
  if(!sb)return;
  await sb.auth.signOut();
  setAuthMsg('Anda sudah keluar.');
};
if($('authGoogle'))$('authGoogle').onclick=async()=>{
  if(!sb){setAuthMsg('Konfigurasi Supabase belum diisi.',true);return;}
  setAuthMsg('Mengalihkan ke Google…');
  const {error}=await sb.auth.signInWithOAuth({
    provider:'google',
    options:{redirectTo:location.origin+location.pathname}
  });
  if(error)setAuthMsg(error.message,true);
};
if($('profAvatarGrid'))$('profAvatarGrid').onclick=e=>{
  const b=e.target.closest('[data-av]');
  if(!b)return;
  sbProfile.avatar=b.dataset.av;
  renderAvatarGrid(sbProfile.avatar);
};
if($('profRandAvatar'))$('profRandAvatar').onclick=()=>{
  sbProfile.avatar=AVATARS[(Math.random()*AVATARS.length)|0];
  renderAvatarGrid(sbProfile.avatar);
};
if($('profileForm'))$('profileForm').onsubmit=async()=>{
  if(!sb||!sbUser)return;
  const name=$('profName').value.trim();
  const target=$('profTarget').value;
  const msg=$('profMsg');
  if(!name){msg.textContent='Username tidak boleh kosong.';return;}
  msg.textContent='Menyimpan…';
  const {error}=await sb.from('profiles').update({
    display_name:name,
    avatar:sbProfile.avatar||'🦊',
    target_level:target
  }).eq('id',sbUser.id);
  if(error){msg.textContent='Gagal menyimpan: '+error.message;return;}
  sbProfile.display_name=name;
  sbProfile.target_level=target;
  updateAuthUI();
  window.KanjiApp?.emitSync?.();
  msg.textContent='Profil berhasil disimpan!';
};

const readyCbs=[],syncCbs=[];
window.KanjiApp={
  getData:()=>D,
  getProg:()=>prog,
  getSupabase:()=>sb,
  getUser:()=>sbUser,
  getProfile:()=>sbProfile,
  isAdmin,
  openAuthModal,
  speakJa(text){
    if(!synth||!text)return;
    const u=new SpeechSynthesisUtterance(text);
    u.lang='ja-JP';
    if(voice)u.voice=voice;
    u.rate=.85;
    synth.cancel();
    synth.speak(u);
  },
  status:st,
  idOf,
  esc,
  romaji,
  touchStreak,
  showView,
  setStatus(k,s){
    const i=idOf(k),o=prog[i]||{s:0,n:0};
    prog[i]={s,n:o.n+1,t:Date.now()};
    touchStreak();
    save('kanji-prog',prog);push(i);stat();mark(k);
    syncCbs.forEach(fn=>fn());
  },
  onReady(fn){if(D.length)fn();else readyCbs.push(fn)},
  onSync(fn){syncCbs.push(fn)},
  onView(fn){viewCbs.push(fn)},
  emitSync(){syncCbs.forEach(fn=>fn())}
};

/* ---------- mulai ---------- */
const hot=window.claude?.hot;
async function start(s){
  s=s||{};
  try{
    const res=await fetch('./data/kanji.json');
    if(!res.ok)throw new Error('HTTP '+res.status);
    D=await res.json();
  }
  catch{$('muat').textContent='Data kanji gagal dimuat. Periksa koneksi, lalu muat ulang halaman ini.';return}
  D.forEach(x=>{by[x.k]=x;const r=[x.on,x.kun].join('・').replace(/\./g,'').split('・').filter(Boolean);
    x.find=[x.k,x.arti,...r.map(hira),...r.map(romaji),...x.words.flatMap(w=>[w[0],w[1],romaji(w[1]),w[2]])].join(' ').toLowerCase()});
  for(const i of ['cari','lv','stt','sSrc','sN'])if(s[i]!=null)$(i).value=s[i];
  $('muat').hidden=true;
  if(MODES[s.mode])mode=s.mode;
  if(s.ses){ses={...s.ses,bad:new Set(s.ses.bad),saved:new Set(s.ses.saved)}}
  const r=parseHash(),l=load('kanji-last','');
  open(ses?ses.q[ses.i]:r.kanji||(by[l]?l:'日'));list();stat();
  findVoice();synth?.addEventListener?.('voiceschanged',findVoice);
  readyCbs.forEach(fn=>fn());
  await sync();
  showView(r.view,true);
  const sp=$('splash');
  if(sp){setTimeout(()=>{sp.classList.add('hide');setTimeout(()=>{sp.hidden=true},380)},350)}
  if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
hot?.snapshot?.(()=>({mode,ses:ses&&{...ses,bad:[...ses.bad],saved:[...ses.saved]},...Object.fromEntries(['cari','lv','stt','sSrc','sN'].map(i=>[i,$(i).value]))}));
hot?.ready?hot.ready(start):start(hot?.data);
}
