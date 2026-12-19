-- Safe on the live database: isolated fixture IDs, no emails sent, every change rolled back.
begin;
insert into auth.users(id,email,raw_user_meta_data) values ('f26dea34-4934-430e-b8f0-2edd7bec861f','classroom-test-f26dea34-4934-430e-b8f0-2edd7bec861f@example.invalid','{}');
insert into auth.users(id,email,raw_user_meta_data) values ('5f7e06c2-f3b0-4bfc-80a1-7728878539ce','classroom-test-5f7e06c2-f3b0-4bfc-80a1-7728878539ce@example.invalid','{}');
insert into auth.users(id,email,raw_user_meta_data) values ('9446cf80-3056-4be7-9805-21839a989974','classroom-test-9446cf80-3056-4be7-9805-21839a989974@example.invalid','{}');
insert into auth.users(id,email,raw_user_meta_data) values ('60542538-ca2e-450c-b604-04ba29407e2b','classroom-test-60542538-ca2e-450c-b604-04ba29407e2b@example.invalid','{}');
update public.profiles set role='teacher' where id='f26dea34-4934-430e-b8f0-2edd7bec861f';
insert into public.students(id,name,user_id) values ('5dcc0013-cb43-46f8-8737-57170b407906','Temporary classroom test 0','5f7e06c2-f3b0-4bfc-80a1-7728878539ce');
insert into public.students(id,name,user_id) values ('7694914a-cf07-4663-808b-10d2f1b5f874','Temporary classroom test 1','9446cf80-3056-4be7-9805-21839a989974');
set local role authenticated;
select set_config('request.jwt.claim.sub','f26dea34-4934-430e-b8f0-2edd7bec861f',true);
insert into public.classroom_notes(id,student_id,category,title,published) values ('b274b38c-1559-4e02-aa7d-49f92b3556e7','5dcc0013-cb43-46f8-8737-57170b407906','lesson','A published',true),('50ce1285-b70c-4af9-85f8-17aed1e40ea6','5dcc0013-cb43-46f8-8737-57170b407906','diary','A draft',false),('0420bcd3-bb2a-4ea6-817f-82e7c28687b9','7694914a-cf07-4663-808b-10d2f1b5f874','conversation','B published',true);
do $$ begin if not ((select count(*) from public.classroom_notes where id in ('b274b38c-1559-4e02-aa7d-49f92b3556e7','50ce1285-b70c-4af9-85f8-17aed1e40ea6','0420bcd3-bb2a-4ea6-817f-82e7c28687b9'))=3) then raise exception 'Teacher must see all notes'; end if; end $$;
update public.classroom_notes set title='A edited',category='diary' where id='b274b38c-1559-4e02-aa7d-49f92b3556e7';
do $$ begin if not ((select title from public.classroom_notes where id='b274b38c-1559-4e02-aa7d-49f92b3556e7')='A edited') then raise exception 'Teacher edit failed'; end if; end $$;
select set_config('request.jwt.claim.sub','5f7e06c2-f3b0-4bfc-80a1-7728878539ce',true);
do $$ begin if not ((select count(*) from public.classroom_notes where student_id='5dcc0013-cb43-46f8-8737-57170b407906')=1) then raise exception 'A must see own published note only'; end if; end $$;
do $$ begin if not (not exists(select 1 from public.classroom_notes where id='0420bcd3-bb2a-4ea6-817f-82e7c28687b9')) then raise exception 'A can see B by direct note ID'; end if; end $$;
do $$ begin begin insert into public.classroom_notes(student_id,category,title) values ('5dcc0013-cb43-46f8-8737-57170b407906','lesson','unauthorized'); raise exception 'Student insert unexpectedly succeeded'; exception when insufficient_privilege then null; end; end $$;
do $$ declare affected integer; begin update public.classroom_notes set student_id='7694914a-cf07-4663-808b-10d2f1b5f874' where id='b274b38c-1559-4e02-aa7d-49f92b3556e7'; get diagnostics affected=row_count; if affected<>0 then raise exception 'Student can reassign note'; end if; delete from public.classroom_notes where id='b274b38c-1559-4e02-aa7d-49f92b3556e7'; get diagnostics affected=row_count; if affected<>0 then raise exception 'Student can delete note'; end if; end $$;
select set_config('request.jwt.claim.sub','9446cf80-3056-4be7-9805-21839a989974',true);
do $$ begin if not (not exists(select 1 from public.classroom_notes where student_id='5dcc0013-cb43-46f8-8737-57170b407906')) then raise exception 'B can see A notes'; end if; end $$;
do $$ begin if not (exists(select 1 from public.classroom_notes where id='0420bcd3-bb2a-4ea6-817f-82e7c28687b9')) then raise exception 'B cannot see own note'; end if; end $$;
select set_config('request.jwt.claim.sub','60542538-ca2e-450c-b604-04ba29407e2b',true);
do $$ begin if not (not exists(select 1 from public.classroom_notes where student_id in ('5dcc0013-cb43-46f8-8737-57170b407906','7694914a-cf07-4663-808b-10d2f1b5f874'))) then raise exception 'Member can see private notes'; end if; end $$;
set local role anon; select set_config('request.jwt.claim.sub','',true);
do $$ begin if not (not exists(select 1 from public.classroom_notes where student_id in ('5dcc0013-cb43-46f8-8737-57170b407906','7694914a-cf07-4663-808b-10d2f1b5f874'))) then raise exception 'Visitor can see notes'; end if; end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','f26dea34-4934-430e-b8f0-2edd7bec861f',true);
delete from public.classroom_notes where id='b274b38c-1559-4e02-aa7d-49f92b3556e7';
do $$ begin if not (not exists(select 1 from public.classroom_notes where id='b274b38c-1559-4e02-aa7d-49f92b3556e7')) then raise exception 'Teacher delete failed'; end if; end $$;

-- The progress tracker shares the same two private classrooms, but has no drafts.
do $$
declare
  room_a uuid := '5dcc0013-cb43-46f8-8737-57170b407906';
  room_b uuid := '7694914a-cf07-4663-808b-10d2f1b5f874';
  entry_a uuid;
  entry_b uuid;
begin
  insert into public.lesson_progress(student_id, lesson_date, status, lesson)
    values (room_a, current_date, 'not_started', 'A') returning id into entry_a;
  insert into public.lesson_progress(student_id, lesson_date, status, lesson)
    values (room_b, current_date, 'absent', 'B') returning id into entry_b;
  update public.lesson_progress set status='done', homework_type='writing', homework='A1' where id=entry_a;
  if not found then raise exception 'Teacher cannot update progress'; end if;

  perform set_config('request.jwt.claim.sub','5f7e06c2-f3b0-4bfc-80a1-7728878539ce',true);
  if not exists (select from public.lesson_progress where id=entry_a and homework='A1')
    or exists (select from public.lesson_progress where id=entry_b) then raise exception 'Progress isolation failed for A'; end if;
  begin
    insert into public.lesson_progress(student_id, lesson_date, status, lesson) values (room_a,current_date,'late','X');
    raise exception 'Student inserted progress';
  exception when insufficient_privilege then null;
  end;
  update public.lesson_progress set status='late' where id=entry_a;
  if found then raise exception 'Student edited progress'; end if;
  delete from public.lesson_progress where id=entry_a;
  if found then raise exception 'Student deleted progress'; end if;

  perform set_config('request.jwt.claim.sub','9446cf80-3056-4be7-9805-21839a989974',true);
  if not exists (select from public.lesson_progress where id=entry_b)
    or exists (select from public.lesson_progress where id=entry_a) then raise exception 'Progress isolation failed for B'; end if;
  perform set_config('request.jwt.claim.sub','60542538-ca2e-450c-b604-04ba29407e2b',true);
  if exists (select from public.lesson_progress where id in (entry_a,entry_b)) then raise exception 'Member sees progress'; end if;
  if has_table_privilege('anon','public.lesson_progress','select,insert,update,delete') then raise exception 'Visitor has progress access'; end if;
  perform set_config('request.jwt.claim.sub','f26dea34-4934-430e-b8f0-2edd7bec861f',true);
  delete from public.lesson_progress where id=entry_a;
  if not found then raise exception 'Teacher cannot delete progress'; end if;
end $$;

-- Lesson summaries: the teacher and the classroom's own student can write; nobody else can read.
do $$
declare
  room_a uuid := '5dcc0013-cb43-46f8-8737-57170b407906';
  room_b uuid := '7694914a-cf07-4663-808b-10d2f1b5f874';
  teacher uuid := 'f26dea34-4934-430e-b8f0-2edd7bec861f';
  student_a uuid := '5f7e06c2-f3b0-4bfc-80a1-7728878539ce';
  sum_t uuid;
  sum_a uuid;
  sum_b uuid;
begin
  perform set_config('request.jwt.claim.sub', teacher::text, true);
  insert into public.lesson_summaries(student_id, title, days) values (room_a, 'T', '[]') returning id into sum_t;
  insert into public.lesson_summaries(student_id, title, days) values (room_b, 'B', '[]') returning id into sum_b;

  perform set_config('request.jwt.claim.sub', student_a::text, true);
  insert into public.lesson_summaries(student_id, title, days, created_by)
    values (room_a, 'A', '[{"dayTitle":"1"}]', teacher) returning id into sum_a;
  if (select created_by from public.lesson_summaries where id = sum_a) <> student_a then raise exception 'created_by was spoofed'; end if;
  if (select count(*) from public.lesson_summaries where id in (sum_t, sum_a, sum_b)) <> 2 then raise exception 'Summary isolation failed for A'; end if;
  update public.lesson_summaries set title = 'A edited', student_id = room_b where id = sum_a;
  if (select student_id from public.lesson_summaries where id = sum_a) <> room_a then raise exception 'Student moved a summary to another room'; end if;
  update public.lesson_summaries set title = 'T edited by A' where id = sum_t;
  if not found then raise exception 'Student cannot edit own room summary'; end if;
  update public.lesson_summaries set title = 'hijack' where id = sum_b;
  if found then raise exception 'Student edited another room summary'; end if;
  delete from public.lesson_summaries where id = sum_b;
  if found then raise exception 'Student deleted another room summary'; end if;
  begin
    insert into public.lesson_summaries(student_id, title, days) values (room_b, 'X', '[]');
    raise exception 'Student inserted into another room';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.lesson_summaries(student_id, title, days) values (room_a, 'X', '{}');
    raise exception 'Non-array days accepted';
  exception when check_violation then null;
  end;

  perform set_config('request.jwt.claim.sub', '9446cf80-3056-4be7-9805-21839a989974', true);
  if exists (select from public.lesson_summaries where id in (sum_t, sum_a)) then raise exception 'B sees A summaries'; end if;
  if not exists (select from public.lesson_summaries where id = sum_b) then raise exception 'B cannot see own summary'; end if;
  perform set_config('request.jwt.claim.sub', '60542538-ca2e-450c-b604-04ba29407e2b', true);
  if exists (select from public.lesson_summaries) then raise exception 'Member sees summaries'; end if;
  begin
    insert into public.lesson_summaries(student_id, title, days) values (room_a, 'M', '[]');
    raise exception 'Member inserted a summary';
  exception when insufficient_privilege then null;
  end;
  if has_table_privilege('anon', 'public.lesson_summaries', 'select,insert,update,delete') then raise exception 'Visitor has summary access'; end if;

  perform set_config('request.jwt.claim.sub', student_a::text, true);
  delete from public.lesson_summaries where id = sum_a;
  if not found then raise exception 'Student cannot delete own room summary'; end if;
  perform set_config('request.jwt.claim.sub', teacher::text, true);
  delete from public.lesson_summaries where id in (sum_t, sum_b);
  if (select count(*) from public.lesson_summaries where id in (sum_t, sum_b)) <> 0 then raise exception 'Teacher cannot delete summaries'; end if;
end $$;
rollback;
select 'PASS: notes, progress and summaries CRUD, student A/B isolation, draft privacy, member/visitor denial, student write denial. Fixtures rolled back.' as result;
