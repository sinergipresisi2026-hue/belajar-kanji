-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor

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

create policy "Users can view own progress"
  on public.kanji_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert own progress"
  on public.kanji_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update own progress"
  on public.kanji_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own progress"
  on public.kanji_progress for delete
  using (auth.uid() = user_id);
