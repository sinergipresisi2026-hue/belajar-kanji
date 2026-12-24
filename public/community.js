{
const App = window.KanjiApp;
const $ = (s) => document.querySelector(s);

/* ---------- Rating & Saran Publik ---------- */
let selectedRating = 5;

function renderStars() {
  const box = $('#fbStars');
  if (!box) return;
  box.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = i <= selectedRating ? '★' : '☆';
    b.className = i <= selectedRating ? 'on' : '';
    b.setAttribute('aria-label', `Rating ${i} bintang`);
    b.onclick = () => {
      selectedRating = i;
      renderStars();
    };
    box.appendChild(b);
  }
}

async function loadFeedback() {
  const sb = App.getSupabase();
  const listEl = $('#fbList');
  const sumEl = $('#fbSummary');
  if (!listEl || !sumEl) return;
  if (!sb) {
    sumEl.textContent = 'Supabase belum dikonfigurasi.';
    return;
  }

  const { data, error } = await sb
    .from('feedback')
    .select('id,user_id,user_name,rating,message,created_at')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    sumEl.textContent = 'Ulasan belum tersedia (pastikan SQL feedback sudah dijalankan).';
    return;
  }

  if (!data || !data.length) {
    sumEl.textContent = 'Belum ada ulasan. Jadilah yang pertama memberi saran!';
    listEl.innerHTML = '';
    return;
  }

  const avg = (data.reduce((a, b) => a + b.rating, 0) / data.length).toFixed(1);
  sumEl.textContent = `Rata-rata ★ ${avg} dari ${data.length} ulasan`;

  const curUser = App.getUser();
  const adm = App.isAdmin();

  listEl.innerHTML = data.map((r) => {
    const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
    const tgl = new Date(r.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    const canDel = adm || (curUser && curUser.id === r.user_id);
    return `
      <article class="fb-item">
        <div class="fb-head">
          <div><strong>${App.esc(r.user_name)}</strong> · <span class="ket">${tgl}</span></div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="fb-rate" aria-label="Rating ${r.rating} dari 5">${stars}</span>
            ${canDel ? `<button type="button" data-del-fb="${r.id}" style="min-height:30px;padding:0 8px;font-size:12px">Hapus</button>` : ''}
          </div>
        </div>
        <p>${App.esc(r.message)}</p>
      </article>
    `;
  }).join('');
}

if ($('#fbList')) {
  $('#fbList').onclick = async (e) => {
    const b = e.target.closest('[data-del-fb]');
    if (!b) return;
    const sb = App.getSupabase();
    if (!sb) return;
    await sb.from('feedback').delete().eq('id', Number(b.dataset.delFb));
    loadFeedback();
  };
}

if ($('#fbForm')) {
  $('#fbForm').onsubmit = async () => {
    const sb = App.getSupabase();
    const user = App.getUser();
    const msgEl = $('#fbMsg');
    if (!user) {
      App.openAuthModal('Silakan masuk terlebih dahulu untuk mengirim ulasan.');
      return;
    }
    const text = $('#fbText').value.trim();
    if (!text) {
      msgEl.textContent = 'Tulis saran atau masukan terlebih dahulu.';
      return;
    }
    msgEl.textContent = 'Mengirim…';
    const prof = App.getProfile?.();
    const userName = `${prof?.avatar || '🦊'} ${prof?.display_name || (user.email ? user.email.split('@')[0] : 'Pengguna')}`;
    const { error } = await sb.from('feedback').insert({
      user_id: user.id,
      user_name: userName,
      rating: selectedRating,
      message: text
    });
    if (error) {
      msgEl.textContent = 'Gagal mengirim: ' + error.message;
      return;
    }
    $('#fbText').value = '';
    msgEl.textContent = 'Terima kasih atas masukan Anda!';
    loadFeedback();
  };
}

/* ---------- Panel Admin ---------- */
async function loadAdmin() {
  if (!App.isAdmin()) return;
  const sb = App.getSupabase();
  const sumEl = $('#adminSummary');
  const bodyEl = $('#adminUsersBody');
  if (!sb || !sumEl || !bodyEl) return;

  bodyEl.innerHTML = '<tr><td colspan="5">Memuat data pengguna…</td></tr>';

  const [{ data: users, error: uErr }, { data: progs, error: pErr }] = await Promise.all([
    sb.from('profiles').select('id,email,display_name,role,is_blocked,created_at').order('created_at', { ascending: false }),
    sb.from('kanji_progress').select('user_id,kanji_id,s,n')
  ]);

  if (uErr || pErr) {
    bodyEl.innerHTML = `<tr><td colspan="5">Gagal memuat data: ${App.esc((uErr || pErr).message)}</td></tr>`;
    return;
  }

  const byUser = {};
  (progs || []).forEach((p) => {
    const u = (byUser[p.user_id] ??= { hafal: 0, tries: 0 });
    if (p.s === 2) u.hafal++;
    u.tries += p.n || 0;
  });

  const totalUsers = (users || []).length;
  const totalHafal = Object.values(byUser).reduce((a, b) => a + b.hafal, 0);
  const blockedCount = (users || []).filter((u) => u.is_blocked).length;

  sumEl.innerHTML = `
    <div class="scard"><div class="ket">Total Pengguna</div><div class="sval">${totalUsers}</div></div>
    <div class="scard"><div class="ket">Total Kanji Hafal (Semua User)</div><div class="sval">${totalHafal}</div></div>
    <div class="scard"><div class="ket">Akun Diblokir</div><div class="sval">${blockedCount}</div></div>
  `;

  const totalKanji = App.getData().length || 1;
  bodyEl.innerHTML = (users || []).map((u) => {
    const st = byUser[u.id] || { hafal: 0, tries: 0 };
    const pct = Math.round((st.hafal / totalKanji) * 100);
    const isSelf = u.id === App.getUser()?.id;
    return `
      <tr>
        <td><strong>${App.esc(u.email || u.display_name || u.id)}</strong><br><span class="ket">${u.role === 'admin' ? 'Admin' : 'Pengguna'}</span></td>
        <td><span class="${u.is_blocked ? 'adm-bad' : 'adm-ok'}">${u.is_blocked ? 'Diblokir' : 'Aktif'}</span></td>
        <td>${st.hafal} / ${totalKanji} (${pct}%)</td>
        <td>${st.tries}x</td>
        <td>
          ${isSelf ? '<span class="ket">Akun Anda</span>' : `
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" data-toggle-block="${u.id}" data-blocked="${u.is_blocked ? '1' : '0'}">${u.is_blocked ? 'Aktifkan' : 'Blokir'}</button>
              <button type="button" data-reset-prog="${u.id}">Reset Progres</button>
            </div>
          `}
        </td>
      </tr>
    `;
  }).join('');
}

if ($('#adminUsersBody')) {
  $('#adminUsersBody').onclick = async (e) => {
    const sb = App.getSupabase();
    if (!sb || !App.isAdmin()) return;
    const blk = e.target.closest('[data-toggle-block]');
    if (blk) {
      const uid = blk.dataset.toggleBlock;
      const next = blk.dataset.blocked !== '1';
      await sb.from('profiles').update({ is_blocked: next }).eq('id', uid);
      loadAdmin();
      return;
    }
    const rst = e.target.closest('[data-reset-prog]');
    if (rst) {
      const uid = rst.dataset.resetProg;
      if (!confirm('Reset semua progres kanji milik pengguna ini?')) return;
      await sb.from('kanji_progress').delete().eq('user_id', uid);
      loadAdmin();
    }
  };
}

if ($('#adminRefresh')) $('#adminRefresh').onclick = loadAdmin;

/* ---------- Papan Peringkat (Leaderboard) ---------- */
async function loadLeaderboard() {
  const sb = App.getSupabase();
  const bodyEl = $('#lbBody');
  if (!bodyEl) return;
  if (!sb) {
    bodyEl.innerHTML = '<tr><td colspan="4">Supabase belum dikonfigurasi.</td></tr>';
    return;
  }
  bodyEl.innerHTML = '<tr><td colspan="4">Memuat peringkat…</td></tr>';
  const { data, error } = await sb.rpc('get_leaderboard');
  if (error) {
    bodyEl.innerHTML = `<tr><td colspan="4">Peringkat belum tersedia (pastikan SQL terbaru sudah dijalankan).</td></tr>`;
    return;
  }
  if (!data || !data.length) {
    bodyEl.innerHTML = '<tr><td colspan="4">Belum ada data peringkat.</td></tr>';
    return;
  }
  const medals = ['🥇', '🥈', '🥉'];
  bodyEl.innerHTML = data.map((r, idx) => `
    <tr>
      <td><strong>${medals[idx] || idx + 1}</strong></td>
      <td><div class="lb-user"><span class="lb-av">${App.esc(r.avatar || '🦊')}</span><div><strong>${App.esc(r.display_name)}</strong><br><span class="lb-tag">${App.esc(r.target_level || 'N5 & N4')}</span></div></div></td>
      <td>${r.hafal_count} kanji</td>
      <td>🔥 ${r.streak_count} hari</td>
    </tr>
  `).join('');
}

if ($('#lbRefresh')) $('#lbRefresh').onclick = loadLeaderboard;

renderStars();
App.onView((v) => {
  if (v === 'ulasan') loadFeedback();
  if (v === 'peringkat') loadLeaderboard();
  if (v === 'admin') loadAdmin();
});
App.onSync(() => {
  if (location.hash === '#ulasan') loadFeedback();
  if (location.hash === '#peringkat') loadLeaderboard();
  if (location.hash === '#admin') loadAdmin();
});
}
