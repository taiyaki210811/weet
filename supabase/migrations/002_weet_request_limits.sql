begin;

create table public.weet_request_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  used integer not null,
  expires_at timestamptz not null,
  primary key (user_id, bucket)
);
alter table public.weet_request_limits enable row level security;
revoke all on public.weet_request_limits from public, anon, authenticated, service_role;

create function public.weet_allow_request(
  actor_id uuid, throttle_bucket text, max_requests integer, window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  checked_at timestamptz := clock_timestamp();
begin
  if actor_id is null or throttle_bucket is null
    or throttle_bucket not in ('match', 'room', 'turn', 'verify', 'private', 'checkout', 'portal')
    or max_requests is null or max_requests not between 1 and 200
    or window_seconds is null or window_seconds not between 1 and 3600 then
    return false;
  end if;

  insert into public.weet_request_limits as current_limit (user_id, bucket, used, expires_at)
  values (actor_id, throttle_bucket, 1, checked_at + make_interval(secs => window_seconds))
  on conflict (user_id, bucket) do update
  set used = case when current_limit.expires_at <= checked_at then 1 else current_limit.used + 1 end,
      expires_at = case when current_limit.expires_at <= checked_at then excluded.expires_at else current_limit.expires_at end
  where current_limit.expires_at <= checked_at or current_limit.used < max_requests;

  return found;
end;
$$;

revoke all on function public.weet_allow_request(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.weet_allow_request(uuid, text, integer, integer) to service_role;

commit;
