{
const App = window.KanjiApp;
const $ = (s) => document.querySelector(s);

const GROUP_COL = {
  Semua: '#4b55c9',
  Angka: '#d6336c',
  Waktu: '#c25e00',
  Orang: '#7c3aed',
  Arah: '#0b7285',
  Alam: '#2b8a3e',
  Kegiatan: '#1c6dd0',
  'Tempat & benda': '#a0522d',
  Sifat: '#b02aa8'
};
const FALLBACK_COLS = ['#2f6b8a', '#6d4c9c', '#0e7490', '#9a3412', '#1d4ed8', '#be185d'];
function colFor(g, idx = 0) {
  return GROUP_COL[g] || FALLBACK_COLS[idx % FALLBACK_COLS.length];
}

const mix = (a) => {
  a = [...a];
  for (let j = a.length - 1; j > 0; j--) {
    const r = (Math.random() * (j + 1)) | 0;
    [a[j], a[r]] = [a[r], a[j]];
  }
  return a;
};

function mkBtn(parent, text, onClick, pressed, color) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.onclick = onClick;
  if (pressed !== undefined) b.setAttribute('aria-pressed', pressed);
  if (color) b.style.setProperty('--c', color);
  $(parent).appendChild(b);
  return b;
}

function drawStrokes(svg, c, anim) {
  svg.innerHTML = c.strokes.map((d) => `<path d="${d}" stroke="var(--line)" stroke-width="6"/>`).join('');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  c.strokes.forEach((d, n) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    p.setAttribute('stroke', `hsl(${(n * 47 + 210) % 360} 70% 52%)`);
    p.setAttribute('stroke-width', 6);
    svg.appendChild(p);
    const m = d.match(/-?[\d.]+/g);
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    if (m) {
      t.setAttribute('x', Number(m[0]) - 6);
      t.setAttribute('y', Number(m[1]) - 2);
    }
    t.textContent = n + 1;
    t.setAttribute('font-size', 8);
    t.setAttribute('fill', 'var(--ink)');
    svg.appendChild(t);
    if (anim && !calm) {
      const L = p.getTotalLength();
      p.style.strokeDasharray = L;
      p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 550, delay: n * 650, fill: 'backwards' });
      t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: n * 650, fill: 'backwards' });
    }
  });
}

/* ---------- Kartu & Kuis (Sensei Style + Smart Review) ---------- */
let kMode = 'Kartu';
let kLevel = 'Semua';
let kGroup = 'Semua';
let deck = [];
let idx = 0;
let back = false;
let score = 0;
let done = 0;
let quiz = null;

function buildDeck(shuf) {
  const D = App.getData();
  const prog = App.getProg();
  let list = D.filter((c) => (kLevel === 'Semua' || c.level === kLevel) && (kGroup === 'Semua' || c.group === kGroup));
  if ($('#kSrs')?.checked) {
    list = [...list].sort((a, b) => {
      const sa = App.status(a.k) === 2 ? 1 : 0;
      const sb = App.status(b.k) === 2 ? 1 : 0;
      if (sa !== sb) return sa - sb;
      return (prog[App.idOf(a.k)]?.t || 0) - (prog[App.idOf(b.k)]?.t || 0);
    });
  } else if (shuf || kMode === 'Tebak') {
    list = mix(list);
  }
  deck = list;
  idx = 0;
  score = 0;
  done = 0;
  back = false;
  quiz = null;
  renderKartu();
}

function renderKartu() {
  const D = App.getData();
  if (!D.length) return;
  ['#kModes', '#kCtl'].forEach((s) => {
    const el = $(s);
    if (el) el.innerHTML = '';
  });

  [
    ['Kartu', 'Flashcard'],
    ['Tebak', 'Tebak Kanji (Kuis)']
  ].forEach(([m, label]) => {
    mkBtn('#kModes', label, () => { kMode = m; buildDeck(false); }, kMode === m);
  });

  const lvSel = $('#kLevelSel');
  if (lvSel) lvSel.value = kLevel;
  const grpSel = $('#kGroupSel');
  if (grpSel) {
    const groups = ['Semua', ...new Set(D.filter((c) => kLevel === 'Semua' || c.level === kLevel).map((c) => c.group))];
    if (!groups.includes(kGroup)) kGroup = 'Semua';
    grpSel.innerHTML = groups.map((g) => `<option value="${App.esc(g)}">${g === 'Semua' ? 'Semua Tema' : App.esc(g)}</option>`).join('');
    grpSel.value = kGroup;
  }

  const mastered = D.filter((c) => App.status(c.k) === 2).length;
  $('#kSum').textContent = `${deck.length} kanji di dek ini · ${mastered}/${D.length} sudah hafal`;

  const card = $('#kCard');
  if (!deck.length) {
    card.innerHTML = '<div class="k-body"><p>Tidak ada kanji pada filter ini.</p></div>';
    return;
  }

  if (kMode === 'Tebak' && idx >= deck.length) {
    const cCol = colFor(kGroup);
    card.style.setProperty('--c', cCol);
    card.innerHTML = `<div class="k-body"><div class="k-big">${score}/${done}</div><p>Kuis selesai! ${score === done ? 'Sempurna!' : 'Ulangi untuk memperbaiki nilai.'}</p></div>`;
    mkBtn('#kCtl', 'Main lagi', () => buildDeck(true), true, cCol);
    return;
  }

  const c = deck[idx];
  const col = colFor(c.group);
  card.style.setProperty('--c', col);
  const w0 = c.words[0] || ['', '', ''];
  const yomi = [c.on, c.kun].filter(Boolean).join('・') || '-';
  const head = `<div class="k-top"><span>${App.esc(c.level)} · ${App.esc(c.group)}</span><span>${idx + 1} / ${deck.length}${kMode === 'Tebak' ? ' · skor ' + score : ''}</span></div>`;
  const info = `<div class="k-arti">${App.esc(c.arti)}</div><p class="ja" style="font-size:1.3rem">${App.esc(yomi)}</p>${w0[0] ? `<p><span class="ja" style="font-size:1.25rem">${App.esc(w0[0])}（${App.esc(w0[1])}）</span><br>${App.esc(w0[2])}</p>` : ''}`;
  const go = (step) => { idx = (idx + step + deck.length) % deck.length; back = false; renderKartu(); };

  if (kMode === 'Kartu') {
    card.innerHTML = head + `<div class="k-body">${
      back
        ? `<svg class="k-svg" viewBox="0 0 109 109" aria-label="Urutan goresan ${c.k}"></svg>${info}`
        : `<div class="k-big" style="font-size:8.5rem">${c.k}</div><p class="ket">Tebak arti dan cara bacanya, lalu balik kartu</p>`
    }</div>`;
    if (back) drawStrokes(card.querySelector('svg'), c, true);

    mkBtn('#kCtl', '‹ Sebelumnya', () => go(-1));
    mkBtn('#kCtl', back ? 'Lihat depan' : 'Balik kartu', () => { back = !back; renderKartu(); }, true, col);
    mkBtn('#kCtl', 'Berikutnya ›', () => go(1));
    if (back) mkBtn('#kCtl', 'Ulangi goresan', renderKartu);
    if (back && w0[1]) mkBtn('#kCtl', '🔊 Dengarkan', () => App.speakJa(w0[1]));

    const isKnown = App.status(c.k) === 2;
    mkBtn('#kCtl', isKnown ? '✓ Sudah hafal' : 'Tandai hafal', () => {
      App.setStatus(c.k, isKnown ? 1 : 2);
      renderKartu();
    }, isKnown, '#168a55');
    mkBtn('#kCtl', 'Acak', () => buildDeck(true));
  } else {
    if (!quiz) {
      const t = w0[1] ? ((Math.random() * 3) | 0) : ((Math.random() * 2) | 0);
      const key = t === 0 ? 'arti' : 'k';
      let others = mix(D.filter((x) => x.k !== c.k && x[key] !== c[key]));
      if (t === 2) others = others.filter((x) => !w0[0].includes(x.k));
      quiz = { t, key, o: mix([c, ...others.slice(0, 3)]), pick: null };
    }
    const ask = [
      `<div class="k-big">${c.k}</div><p>Apa artinya?</p>`,
      `<div class="k-arti" style="margin:18px 0">${App.esc(c.arti)}</div><p>Kanji yang mana?</p>`,
      `<div class="k-big" style="font-size:2.6rem">${App.esc(w0[1])}</div><p>（${App.esc(w0[2])}）Kanji mana yang ada di kata ini?</p>`
    ][quiz.t];

    card.innerHTML = head + `<div class="k-body">${ask}<div class="k-opts" id="kOpts"></div>${quiz.pick ? `<p style="margin-top:12px" aria-live="polite"><b>${quiz.pick === c ? 'Benar!' : 'Belum tepat.'}</b></p>${info}` : ''}</div>`;
    quiz.o.forEach((o) => {
      const label = quiz.key === 'arti' ? o.arti.split(';')[0] : o.k;
      const b = mkBtn('#kOpts', label, () => {
        if (quiz.pick) return;
        quiz.pick = o;
        done++;
        if (o === c) {
          score++;
          App.touchStreak();
        }
        renderKartu();
      });
      if (quiz.key === 'k') b.classList.add('ja');
      if (quiz.pick) {
        if (o === c) b.classList.add('ok');
        else if (o === quiz.pick) b.classList.add('no');
      }
    });
    if (quiz.pick) {
      if (w0[1]) mkBtn('#kCtl', '🔊 Dengarkan', () => App.speakJa(w0[1]));
      mkBtn('#kCtl', idx + 1 < deck.length ? 'Soal berikutnya' : 'Lihat nilai', () => { idx++; quiz = null; renderKartu(); }, true, col);
    }
    mkBtn('#kCtl', 'Mulai ulang', () => buildDeck(true));
  }
}

if ($('#kSrs')) $('#kSrs').onchange = () => buildDeck(false);
if ($('#kLevelSel')) $('#kLevelSel').onchange = (e) => { kLevel = e.target.value; kGroup = 'Semua'; buildDeck(false); };
if ($('#kGroupSel')) $('#kGroupSel').onchange = (e) => { kGroup = e.target.value; buildDeck(false); };

/* ---------- Statistik View ---------- */
function renderStats() {
  const D = App.getData();
  const prog = App.getProg();
  const box = $('#statCards');
  if (!box || !D.length) return;

  const n5 = D.filter((x) => x.level === 'N5');
  const n4 = D.filter((x) => x.level === 'N4');
  const h5 = n5.filter((x) => App.status(x.k) === 2).length;
  const h4 = n4.filter((x) => App.status(x.k) === 2).length;
  const totalTries = Object.values(prog).reduce((a, b) => a + (b?.n || 0), 0);

  let streak = { count: 0, lastDate: '' };
  try { streak = JSON.parse(localStorage.getItem('kanji-streak')) || streak; } catch {}
  const today = new Date().toISOString().slice(0, 10);
  const yest = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const activeStreak = (streak.lastDate === today || streak.lastDate === yest) ? streak.count : 0;

  const p5 = n5.length ? Math.round((h5 / n5.length) * 100) : 0;
  const p4 = n4.length ? Math.round((h4 / n4.length) * 100) : 0;

  box.innerHTML = `
    <div class="scard">
      <div class="ket">Streak Harian</div>
      <div class="sval">🔥 ${activeStreak} hari</div>
      <p class="ket">${activeStreak ? 'Pertahankan latihan tiap hari!' : 'Selesaikan 1 kanji hari ini untuk mulai streak.'}</p>
    </div>
    <div class="scard">
      <div class="ket">JLPT N5</div>
      <div class="sval">${h5} / ${n5.length}</div>
      <p class="ket">${p5}% kanji hafal</p>
      <div class="sbar"><div style="width:${p5}%"></div></div>
    </div>
    <div class="scard">
      <div class="ket">JLPT N4</div>
      <div class="sval">${h4} / ${n4.length}</div>
      <p class="ket">${p4}% kanji hafal</p>
      <div class="sbar"><div style="width:${p4}%"></div></div>
    </div>
    <div class="scard">
      <div class="ket">Total Latihan Menulis</div>
      <div class="sval">${totalTries}x</div>
      <p class="ket">Gabungan latihan goresan &amp; kartu</p>
    </div>
  `;
}

/* ---------- PWA Install App ---------- */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  ['#installBtn', '#installBtnMob'].forEach((s) => {
    const el = $(s);
    if (el) el.hidden = false;
  });
});

async function triggerInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    ['#installBtn', '#installBtnMob'].forEach((s) => {
      const el = $(s);
      if (el) el.hidden = true;
    });
  } else {
    const hint = $('#pwaHint');
    if (hint) {
      hint.textContent = 'Di Chrome/Edge: klik ikon Install di address bar. Di iPhone (Safari): ketuk Share → Add to Home Screen.';
    }
    App.showView('statistik');
  }
}

['#installBtn', '#installBtnMob', '#installBtnStat'].forEach((s) => {
  const el = $(s);
  if (el) el.onclick = triggerInstall;
});

App.onReady(() => {
  buildDeck(false);
  renderStats();
});
App.onSync(() => {
  renderKartu();
  renderStats();
});
App.onView((v) => {
  if (v === 'kartu') renderKartu();
  if (v === 'statistik') renderStats();
});
}
