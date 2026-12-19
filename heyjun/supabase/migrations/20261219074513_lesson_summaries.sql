-- 수업내용정리(Gemini로 만든 학습 노트). 수업실(학생)마다 여러 개를 보관한다.
-- 강사와 해당 수업실의 학생만 읽고 쓴다. 학생은 자기 수업실에서만 만들고 고치고 지울 수 있다.
create table public.lesson_summaries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array' and octet_length(sources::text) <= 50000),
  days jsonb not null check (jsonb_typeof(days) = 'array' and octet_length(days::text) <= 2000000),
  model text not null default '' check (char_length(model) <= 80),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lesson_summaries_student_updated_idx on public.lesson_summaries(student_id, updated_at desc);

-- 작성자·작성 시각·수업실은 서버가 정하고, 수정해도 바뀌지 않는다.
create function private.stamp_lesson_summary() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.student_id := old.student_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger stamp_lesson_summary before insert or update on public.lesson_summaries
  for each row execute function private.stamp_lesson_summary();

alter table public.lesson_summaries enable row level security;
revoke all on public.lesson_summaries from public, anon, authenticated;
grant select, insert, update, delete on public.lesson_summaries to authenticated;
create policy "summaries read" on public.lesson_summaries for select to authenticated
  using ((select private.is_teacher()) or private.owns_student(student_id));
create policy "summaries insert" on public.lesson_summaries for insert to authenticated
  with check ((select private.is_teacher()) or private.owns_student(student_id));
create policy "summaries update" on public.lesson_summaries for update to authenticated
  using ((select private.is_teacher()) or private.owns_student(student_id))
  with check ((select private.is_teacher()) or private.owns_student(student_id));
create policy "summaries delete" on public.lesson_summaries for delete to authenticated
  using ((select private.is_teacher()) or private.owns_student(student_id));
