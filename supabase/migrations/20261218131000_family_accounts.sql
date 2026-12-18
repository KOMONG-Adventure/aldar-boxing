insert into public.student_parent_links(parent_id,student_id)
select user_id,child_id from public.teacher_profiles where role='child' and child_id is not null on conflict do nothing;
update public.teacher_profiles set role='parent' where role='child';
