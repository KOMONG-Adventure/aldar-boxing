alter table public.teacher_profiles drop constraint teacher_profiles_role_check,
 add check(role in ('teacher','super_admin','parent','child')),
 add column pending boolean not null default false,
 add column child_id text unique references public.students(id) on delete set null,
 add check(not pending or not enabled);
alter table public.sessions add column teacher_id uuid references public.teacher_profiles(user_id) on delete set null;
alter table public.user_notifications add column image_path text;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('club-notices','club-notices',false,3145728,array['image/jpeg','image/png','image/webp']);

create function public.queue_profile() returns trigger language plpgsql set search_path='' as $$
begin
 if new.role <> 'super_admin' then
  new.enabled:=false;
  new.pending:=true;
 end if;
 return new;
end $$;
create trigger queue_profile before insert on public.teacher_profiles for each row execute function public.queue_profile();
create function public.notify_request() returns trigger language plpgsql set search_path='' as $$
begin
 if new.pending then
 insert into public.user_notifications(recipient_id,title,message,event_key)
 select user_id,'Шинэ эрхийн хүсэлт',new.name||' · '||new.username||' · '||
 case new.role when 'teacher' then 'Багш' when 'child' then 'Хүүхэд' else 'Эцэг эх' end||' — Тохиргооноос шалгана уу.','request:'||new.user_id
 from public.teacher_profiles where enabled and role='super_admin';
 if not found then raise exception 'No approver'; end if;
 end if;
 return new;
end $$;
create trigger notify_request after insert on public.teacher_profiles for each row execute function public.notify_request();

create view public.child_classes with (security_invoker=true) as
select c.user_id child_id,c.name child_name,s.id,s.title,s.coach,t.user_id teacher_id,t.name teacher_name,
 (select jsonb_agg(jsonb_build_object('day',l.day_of_week,'start',left(l.start_time::text,5),'end',left(l.end_time::text,5)) order by l.day_of_week) from public.session_time_slots l where l.session_id=s.id) slots,s.specific_date
from public.teacher_profiles c join public.session_enrollments e on e.student_id=c.child_id
join public.sessions s on s.id=e.session_id
left join public.teacher_profiles t on t.user_id=s.teacher_id and t.enabled and t.role='teacher'
where c.enabled and c.role='child';
revoke all on public.child_classes from public,anon,authenticated;
grant select on public.child_classes to service_role;
create table public.club_messages(
 id uuid primary key default gen_random_uuid(),
 child_id uuid not null references public.teacher_profiles(user_id) on delete cascade,
 teacher_id uuid not null references public.teacher_profiles(user_id) on delete cascade,
 from_child boolean not null, message text not null check(length(trim(message)) between 1 and 1000),
 created_at timestamptz not null default now());
alter table public.club_messages enable row level security;
revoke all on public.club_messages from public,anon,authenticated;
grant select,insert on public.club_messages to service_role;
create index on public.club_messages(child_id,teacher_id,created_at);
create function public.notify_chat() returns trigger language plpgsql set search_path='' as $$
declare relation public.child_classes;
begin
 select * into strict relation from public.child_classes where child_id=new.child_id and teacher_id=new.teacher_id limit 1;
 insert into public.user_notifications(recipient_id,sender_id,title,message)
 values(case when new.from_child then new.teacher_id else new.child_id end,
 case when new.from_child then new.child_id else new.teacher_id end,'Шинэ зурвас',
 left(case when new.from_child then relation.child_name else relation.teacher_name end,100)||' · '||relation.title||' — Чатаа шалгана уу.');
 return new;
end $$;
create trigger notify_chat after insert on public.club_messages for each row execute function public.notify_chat();
