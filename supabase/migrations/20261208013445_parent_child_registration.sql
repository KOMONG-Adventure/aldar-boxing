create function public.register_parent_student(p_parent uuid,p_row jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare v_id text:=p_row->>'id';
begin
 if not exists(select 1 from public.teacher_profiles where user_id=p_parent and role='parent' and enabled) then raise exception 'Parent account required'; end if;
 if v_id is null or v_id not like ('parent_'||p_parent::text||'_%') then raise exception 'Invalid registration ID'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_id,0));
 if exists(select 1 from public.students where id=v_id) then
   if exists(select 1 from public.student_parent_links where parent_id=p_parent and student_id=v_id) then return false; end if;
   raise exception 'Registration already exists';
 end if;
 insert into public.students select (jsonb_populate_record(null::public.students,p_row||jsonb_build_object('status','UNPAID','payment_date','','expire_date','','sibling_student_id',null,'parent_user_id',null,'updated_at',now()))).*;
 insert into public.student_parent_links(parent_id,student_id) values(p_parent,v_id);
 return true;
end;$$;
revoke all on function public.register_parent_student(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.register_parent_student(uuid,jsonb) to service_role;
