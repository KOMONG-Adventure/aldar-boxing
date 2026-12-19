create table public.chat_push_keys (
 id boolean primary key default true check (id),
 public_key text not null,
 private_key text not null
);
create table public.chat_push_subscriptions (
 endpoint text primary key,
 user_id uuid not null references public.teacher_profiles(user_id) on delete cascade,
 subscription jsonb not null
);
create index on public.chat_push_subscriptions(user_id);
alter table public.chat_push_keys enable row level security;
alter table public.chat_push_subscriptions enable row level security;
revoke all on public.chat_push_keys,public.chat_push_subscriptions from public,anon,authenticated;
grant select,insert on public.chat_push_keys to service_role;
grant select,insert,update,delete on public.chat_push_subscriptions to service_role;
notify pgrst, 'reload schema';
