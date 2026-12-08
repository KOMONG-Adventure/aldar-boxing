alter table public.teacher_profiles drop constraint teacher_profiles_role_check;
alter table public.teacher_profiles add constraint teacher_profiles_role_check check(role in ('teacher','super_admin','parent'));
create table public.student_parent_links (
 parent_id uuid not null references public.teacher_profiles(user_id) on delete cascade,
 student_id text not null references public.students(id) on delete cascade,
 primary key(parent_id,student_id)
);
create index student_parent_student_idx on public.student_parent_links(student_id);
alter table public.student_parent_links enable row level security;
revoke all on public.student_parent_links from anon,authenticated;
grant all on public.student_parent_links to service_role;
create table public.user_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references public.teacher_profiles(user_id) on delete cascade,
 sender_id uuid not null references public.teacher_profiles(user_id) on delete cascade,
 title text not null check(length(title) between 1 and 120),
 message text not null check(length(message) between 1 and 2000),
 event_key text,
 read_at timestamptz,
 created_at timestamptz not null default now(),
 unique(recipient_id,event_key)
);
create index user_notifications_inbox_idx on public.user_notifications(recipient_id,created_at desc);
alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from anon,authenticated;
grant all on public.user_notifications to service_role;
alter table public.attendance_records add column check_out_time text;
create function public.checkout_training(p_session text,p_student text,p_date date) returns void
language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_session,0));
 if p_date <> (now() at time zone 'Asia/Ulaanbaatar')::date then raise exception 'Checkout is only available today'; end if;
 update public.attendance_records set check_out_time=coalesce(check_out_time,to_char(now() at time zone 'Asia/Ulaanbaatar','HH24:MI'))
 where session_id=p_session and student_id=p_student and date=p_date and status='present';
 if not found then raise exception 'Student must be present before checkout'; end if;
end;$$;
revoke all on function public.checkout_training(text,text,date) from public,anon,authenticated;
grant execute on function public.checkout_training(text,text,date) to service_role;
