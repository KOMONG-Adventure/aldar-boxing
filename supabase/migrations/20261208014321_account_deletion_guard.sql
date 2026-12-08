alter table public.user_notifications alter column sender_id drop not null;
alter table public.user_notifications drop constraint user_notifications_sender_id_fkey;
alter table public.user_notifications add constraint user_notifications_sender_id_fkey foreign key(sender_id) references public.teacher_profiles(user_id) on delete set null;
create function public.prepare_account_deletion(p_actor uuid,p_target uuid,p_confirmation text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare target public.teacher_profiles;
begin
 perform pg_advisory_xact_lock(hashtextextended('aldar_account_deletion',0));
 if not exists(select 1 from public.teacher_profiles where user_id=p_actor and role='super_admin' and enabled) then
   raise exception 'Супер админы идэвхтэй эрх шаардлагатай.';
 end if;
 if p_actor=p_target then raise exception 'Өөрийн нэвтэрсэн аккаунтыг устгах боломжгүй.'; end if;
 select * into target from public.teacher_profiles where user_id=p_target for update;
 if not found then return false; end if;
 if p_confirmation is distinct from target.username then raise exception 'Аккаунтын мэдээлэл өөрчлөгдсөн. Жагсаалтыг шинэчлээд дахин оролдоно уу.'; end if;
 if target.role='super_admin' and target.enabled and
   (select count(*) from public.teacher_profiles where role='super_admin' and enabled)<=1 then
   raise exception 'Сүүлийн идэвхтэй супер админыг устгах боломжгүй.';
 end if;
 update public.teacher_profiles set enabled=false where user_id=p_target;
 return true;
end;$$;
revoke all on function public.prepare_account_deletion(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.prepare_account_deletion(uuid,uuid,text) to service_role;
