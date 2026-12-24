-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor
-- Aman dijalankan ulang (idempotent) meski tabel kanji_progress sudah ada sebelumnya.

-- 1. Fungsi cek Admin (khusus email pemilik)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'sinergipresisi.2026@gmail.com';
$$;

-- 2. Tabel profiles untuk menyimpan daftar pengguna & status blokir
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'user',
  is_blocked boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profiles: own or admin select" on public.profiles;
create policy "Profiles: own or admin select"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Profiles: own insert" on public.profiles;
create policy "Profiles: own insert"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Profiles: own or admin update" on public.profiles;
create policy "Profiles: own or admin update"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Trigger otomatis buat profile saat user baru mendaftar
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    split_part(coalesce(new.email, 'user'), '@', 1),
    case when new.email = 'sinergipresisi.2026@gmail.com' then 'admin' else 'user' end
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill user yang sudah terdaftar sebelumnya ke tabel profiles
insert into public.profiles (id, email, display_name, role)
select
  id,
  email,
  split_part(coalesce(email, 'user'), '@', 1),
  case when email = 'sinergipresisi.2026@gmail.com' then 'admin' else 'user' end
from auth.users
on conflict (id) do update set email = excluded.email;

-- 3. Tabel kanji_progress (ditambah akses baca/hapus untuk Admin)
create table if not exists public.kanji_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  kanji_id text not null,
  s smallint not null default 0,
  n integer not null default 0,
  t bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, kanji_id)
);

alter table public.kanji_progress enable row level security;

drop policy if exists "Users can view own progress" on public.kanji_progress;
create policy "Users can view own progress"
  on public.kanji_progress for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can insert own progress" on public.kanji_progress;
create policy "Users can insert own progress"
  on public.kanji_progress for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own progress" on public.kanji_progress;
create policy "Users can update own progress"
  on public.kanji_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own progress" on public.kanji_progress;
create policy "Users can delete own progress"
  on public.kanji_progress for delete
  using (auth.uid() = user_id or public.is_admin());

-- 4. Tabel feedback (Rating & Saran publik)
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null,
  rating smallint not null check (rating between 1 and 5),
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

drop policy if exists "Feedback: anyone can read" on public.feedback;
create policy "Feedback: anyone can read"
  on public.feedback for select
  using (true);

drop policy if exists "Feedback: authenticated insert own" on public.feedback;
create policy "Feedback: authenticated insert own"
  on public.feedback for insert
  with check (auth.uid() = user_id);

drop policy if exists "Feedback: owner or admin delete" on public.feedback;
create policy "Feedback: owner or admin delete"
  on public.feedback for delete
  using (auth.uid() = user_id or public.is_admin());

-- 5. Tambah kolom streak harian & profil di profiles (aman jika sudah ada)
alter table public.profiles add column if not exists streak_count integer not null default 0;
alter table public.profiles add column if not exists streak_last_date text;
alter table public.profiles add column if not exists avatar text not null default '🦊';
alter table public.profiles add column if not exists target_level text not null default 'N5 & N4';

-- 6. Fungsi Leaderboard aman (hanya tampilkan nama, avatar, target, jumlah hafal, & streak, tanpa email)
drop function if exists public.get_leaderboard();
create or replace function public.get_leaderboard()
returns table (
  display_name text,
  avatar text,
  target_level text,
  hafal_count bigint,
  streak_count integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(nullif(p.display_name, ''), 'Pelajar') as display_name,
    coalesce(nullif(p.avatar, ''), '🦊') as avatar,
    coalesce(nullif(p.target_level, ''), 'N5 & N4') as target_level,
    count(kp.kanji_id) filter (where kp.s = 2) as hafal_count,
    coalesce(p.streak_count, 0) as streak_count
  from public.profiles p
  left join public.kanji_progress kp on kp.user_id = p.id
  where coalesce(p.is_blocked, false) = false
  group by p.id, p.display_name, p.avatar, p.target_level, p.streak_count
  order by hafal_count desc, streak_count desc
  limit 15;
$$;

-- 7. Berikan hak akses tabel & fungsi ke role anon & authenticated
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.kanji_progress to authenticated;
grant select on public.feedback to anon, authenticated;
grant insert, delete on public.feedback to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.get_leaderboard() to anon, authenticated;
