create table public.parent_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 phone text unique not null check (phone ~ '^[0-9]{8}$'),
 name text not null check (length(name) between 1 and 100),
 login_email text unique not null,
 created_at timestamptz not null default now()
);
alter table public.parent_profiles enable row level security;
revoke all on public.parent_profiles from anon,authenticated;
grant all on public.parent_profiles to service_role;
alter table public.students add column parent_user_id uuid references public.parent_profiles(user_id) on delete set null;
create index students_parent_user_idx on public.students(parent_user_id) where parent_user_id is not null;
