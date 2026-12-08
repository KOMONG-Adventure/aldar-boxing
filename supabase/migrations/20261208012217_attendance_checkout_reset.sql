create function public.reset_checkout_on_status_change() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status is distinct from old.status then new.check_out_time=null; end if;
 return new;
end;$$;
create trigger attendance_reset_checkout before update of status on public.attendance_records for each row execute function public.reset_checkout_on_status_change();
revoke all on function public.reset_checkout_on_status_change() from public,anon,authenticated;
