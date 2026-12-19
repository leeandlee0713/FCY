-- One row per lesson. Only the classroom's student and the teacher can read it.
create table public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  lesson_date date not null,
  status text not null check (status in ('not_started', 'late', 'absent', 'done', 'review')),
  lesson text not null check (char_length(trim(lesson)) between 1 and 3000),
  lesson_url text not null default '' check (char_length(lesson_url) <= 2048 and (lesson_url = '' or lesson_url ~* '^https?://')),
  homework_type text not null default '' check (homework_type in ('', 'vocabulary', 'writing', 'reading', 'speaking', 'listening')),
  homework text not null default '' check (char_length(homework) <= 3000),
  note text not null default '' check (char_length(note) <= 3000),
  question text not null default '' check (char_length(question) <= 3000),
  created_at timestamptz not null default now()
);
create index lesson_progress_student_date_idx on public.lesson_progress(student_id, lesson_date desc, created_at desc);
alter table public.lesson_progress enable row level security;
revoke all on public.lesson_progress from public, anon, authenticated;
grant select, insert, update, delete on public.lesson_progress to authenticated;
create policy "progress read" on public.lesson_progress for select to authenticated
  using ((select private.is_teacher()) or private.owns_student(student_id));
create policy "progress insert" on public.lesson_progress for insert to authenticated
  with check ((select private.is_teacher()));
create policy "progress update" on public.lesson_progress for update to authenticated
  using ((select private.is_teacher())) with check ((select private.is_teacher()));
create policy "progress delete" on public.lesson_progress for delete to authenticated
  using ((select private.is_teacher()));
