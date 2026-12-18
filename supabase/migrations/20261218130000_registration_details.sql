alter table public.teacher_profiles add column request_data jsonb;
create function public.approve_registration(p_actor uuid,p_user uuid,p_student text default null) returns void
language plpgsql set search_path='' as $$
declare p public.teacher_profiles; d jsonb; sid text;
begin
 perform pg_advisory_xact_lock(hashtextextended('aldar_registration',0));
 if not exists(select 1 from public.teacher_profiles where user_id=p_actor and enabled and role='super_admin') then raise exception 'Супер админы эрх шаардлагатай.'; end if;
 select * into strict p from public.teacher_profiles where user_id=p_user and pending for update;
 d:=p.request_data;
 sid:=nullif(p_student,'');
 if d is not null and sid is null then
 if exists(select 1 from public.students where lower(register_number)=lower(d->>'register_number')) then raise exception 'Энэ регистр бүртгэлтэй. Сурагчтай холбож зөвшөөрнө үү.'; end if;
 sid:='approved_'||p.user_id;
 insert into public.students(id,last_name,name,phone,birth_date,register_number,gender,blood_type,weight,height,district,address_detail,guardians,joined_date)
 values(sid,d->>'last_name',d->>'child_name',p.username,d->>'birth_date',d->>'register_number',d->>'gender',d->>'blood_type',d->>'weight',d->>'height',d->>'district',d->>'address_detail',
 jsonb_build_array(jsonb_build_object('name',d->>'guardian_name','phone',d->>'guardian_phone','relation',d->>'relation')),to_char(now() at time zone 'Asia/Ulaanbaatar','YYYY-MM-DD'));
 end if;
 if sid is not null and not exists(select 1 from public.students where id=sid) then raise exception 'Сурагч олдсонгүй.'; end if;
 if p.role='child' and sid is null then raise exception 'Сурагч сонгоно уу.'; end if;
 if p.role='parent' and sid is not null then
 insert into public.student_parent_links(parent_id,student_id) values(p.user_id,sid) on conflict do nothing;
 end if;
 update public.teacher_profiles set pending=false,enabled=true,child_id=case when p.role='child' then sid else null end where user_id=p_user;
 update public.user_notifications set read_at=now() where event_key='request:'||p_user;
end $$;
revoke all on function public.approve_registration(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.approve_registration(uuid,uuid,text) to service_role;
