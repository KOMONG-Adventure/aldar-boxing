create view public.family_chat_classes with (security_invoker=true) as
select f.user_id as child_id, f.name || ' (' || st.name || ')' as child_name,
 s.id,s.title,s.coach,t.user_id as teacher_id,t.name as teacher_name
from public.teacher_profiles f
join public.student_parent_links l on l.parent_id=f.user_id
join public.students st on st.id=l.student_id
join public.session_enrollments e on e.student_id=st.id
join public.sessions s on s.id=e.session_id
join public.teacher_profiles t on t.user_id=s.teacher_id and t.enabled and t.role='teacher'
where f.enabled and f.role='parent';
revoke all on public.family_chat_classes from public,anon,authenticated;
grant select on public.family_chat_classes to service_role;

create or replace function public.notify_chat() returns trigger language plpgsql set search_path='' as $$
declare relation record;
begin
 select * into strict relation from (
   select child_id,child_name,teacher_id,teacher_name,title from public.child_classes
   union all
   select child_id,child_name,teacher_id,teacher_name,title from public.family_chat_classes
 ) c where child_id=new.child_id and teacher_id=new.teacher_id order by title limit 1;
 insert into public.user_notifications(recipient_id,sender_id,title,message)
 values(case when new.from_child then new.teacher_id else new.child_id end,
 case when new.from_child then new.child_id else new.teacher_id end,'Шинэ зурвас',
 left(case when new.from_child then relation.child_name else relation.teacher_name end,100)||' · '||relation.title||' — Чатаа шалгана уу.');
 return new;
end $$;
