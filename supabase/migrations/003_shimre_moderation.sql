begin;

create schema if not exists shimre_moderation;
revoke all on schema shimre_moderation from public, anon, authenticated, service_role;

create table shimre_moderation.user_bans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_ban_id uuid references shimre_moderation.user_bans(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  banned_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  unique (user_id, source_ban_id),
  check (expires_at is null or expires_at > banned_at)
);
create index shimre_bans_subject on shimre_moderation.user_bans (user_id) where revoked_at is null;

create table shimre_moderation.ban_fingerprints (
  user_id uuid not null references auth.users(id) on delete cascade,
  cookie_hash text not null,
  storage_hash text,
  visitor_hash text,
  ip_hash text,
  last_seen_at timestamptz not null default now(),
  primary key (user_id, cookie_hash)
);
create index shimre_fingerprints_cookie on shimre_moderation.ban_fingerprints (cookie_hash);
create index shimre_fingerprints_storage on shimre_moderation.ban_fingerprints (storage_hash) where storage_hash is not null;
create index shimre_fingerprints_visitor on shimre_moderation.ban_fingerprints (visitor_hash) where visitor_hash is not null;
create index shimre_fingerprints_network on shimre_moderation.ban_fingerprints (ip_hash, last_seen_at)
  where ip_hash is not null;
create index shimre_fingerprints_seen on shimre_moderation.ban_fingerprints (last_seen_at);

create table shimre_moderation.sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  cookie_hash text not null,
  expires_at timestamptz not null,
  foreign key (user_id, cookie_hash) references shimre_moderation.ban_fingerprints on delete cascade
);
create index shimre_sessions_expiry on shimre_moderation.sessions (expires_at);

create table shimre_moderation.signup_limits (
  ip_hash text not null,
  method text not null,
  used integer not null,
  expires_at timestamptz not null,
  primary key (ip_hash, method)
);
create index shimre_signup_expiry on shimre_moderation.signup_limits (expires_at);

create table shimre_moderation.admission_policy (
  singleton boolean primary key check (singleton),
  require_verified_session boolean not null default true
);
insert into shimre_moderation.admission_policy(singleton) values (true);

create table shimre_moderation.maintenance (
  singleton boolean primary key check (singleton),
  last_pruned_at timestamptz not null
);
insert into shimre_moderation.maintenance values (true, now());

create table shimre_moderation.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  target_id uuid references auth.users(id) on delete set null,
  ban_id uuid references shimre_moderation.user_bans(id) on delete set null,
  action text not null check (action in ('ban', 'unban', 'linked')),
  created_at timestamptz not null default now()
);

alter table shimre_moderation.user_bans enable row level security;
alter table shimre_moderation.ban_fingerprints enable row level security;
alter table shimre_moderation.sessions enable row level security;
alter table shimre_moderation.signup_limits enable row level security;
alter table shimre_moderation.audit_log enable row level security;
alter table shimre_moderation.maintenance enable row level security;
alter table shimre_moderation.admission_policy enable row level security;
revoke all on all tables in schema shimre_moderation from public, anon, authenticated, service_role;

insert into shimre_moderation.user_bans(user_id, reason)
select id, '既存のアカウント停止フラグ' from public.profiles where is_banned is true;

create function shimre_moderation.current_ban(subject uuid)
returns table (ban_id uuid, until_at timestamptz)
language sql stable set search_path = '' as $$
  select root.id, root.expires_at
  from shimre_moderation.user_bans b
  join shimre_moderation.user_bans root on root.id = coalesce(b.source_ban_id, b.id)
  where b.user_id = subject and b.revoked_at is null and root.revoked_at is null
    and (root.expires_at is null or root.expires_at > now())
  order by root.expires_at desc nulls first, root.banned_at desc, root.id
  limit 1;
$$;

-- Only devices associated with the original banned account can identify
-- another account. Observations from a linked account never extend the ban.
create function shimre_moderation.device_ban(
  subject uuid, device_cookie text, device_storage text, visitor text, network text
) returns table (ban_id uuid, until_at timestamptz, strong boolean)
language sql stable set search_path = '' as $$
  with observations as (
    select f.user_id,
      bool_or(coalesce(f.cookie_hash = device_cookie or f.storage_hash = device_storage, false)
        or coalesce(f.visitor_hash = visitor and f.ip_hash = network
          and f.last_seen_at > now() - interval '7 days', false)) as corroborated
    from shimre_moderation.ban_fingerprints f
    where f.last_seen_at > now() - interval '180 days'
      and (f.cookie_hash = device_cookie or f.storage_hash = device_storage
        or (f.visitor_hash = visitor and f.last_seen_at > now() - interval '30 days'))
    group by f.user_id
  )
  select b.id, b.expires_at, o.corroborated
  from observations o
  join shimre_moderation.user_bans b on b.user_id = o.user_id and b.source_ban_id is null
  where b.revoked_at is null and (b.expires_at is null or b.expires_at > now())
    and not exists (
      select 1 from shimre_moderation.user_bans exemption
      where exemption.user_id = subject and exemption.source_ban_id = b.id and exemption.revoked_at is not null
    )
  order by o.corroborated desc, b.expires_at desc nulls first, b.banned_at desc, b.id
  limit 1;
$$;

create function shimre_moderation.close_weet_rooms(subject uuid)
returns void
language sql set search_path = '' as $$
  update public.signal_rooms set status = 'closed', updated_at = now()
  where status in ('waiting', 'matched') and subject::text in (user_a, user_b);
$$;

create function shimre_moderation.link_ban(subject uuid, root_id uuid)
returns boolean
language plpgsql set search_path = '' as $$
declare
  linked_id uuid;
begin
  -- Share the same lock order as the administrator and Weet matchmaking.
  perform pg_advisory_xact_lock(145008311, 1);
  perform 1 from shimre_moderation.user_bans
  where id = root_id and source_ban_id is null and revoked_at is null and user_id <> subject
    and (expires_at is null or expires_at > now())
  for update;
  if not found then return false; end if;

  insert into shimre_moderation.user_bans(user_id, source_ban_id, reason)
  values (subject, root_id, '停止済みブラウザーとの一致')
  on conflict (user_id, source_ban_id) do nothing
  returning id into linked_id;
  if linked_id is not null then
    insert into shimre_moderation.audit_log(target_id, ban_id, action) values (subject, linked_id, 'linked');
    perform shimre_moderation.close_weet_rooms(subject);
  end if;
  return exists (
    select 1 from shimre_moderation.user_bans
    where user_id = subject and source_ban_id = root_id and revoked_at is null
  );
end;
$$;

create function shimre_moderation.session_decision(subject uuid, session_key uuid)
returns table (status text, until_at timestamptz, root_id uuid, strong boolean, bound_cookie text)
language plpgsql stable set search_path = '' as $$
declare
  matched record;
  device shimre_moderation.ban_fingerprints%rowtype;
begin
  select * into matched from shimre_moderation.current_ban(subject);
  if found then return query select 'banned'::text, matched.until_at, matched.ban_id, false, null::text; return; end if;
  if exists (select 1 from public.profiles where id = subject and is_banned is true) then
    return query select 'banned'::text, null::timestamptz, null::uuid, false, null::text; return;
  end if;

  select f.* into device from shimre_moderation.sessions s
  join shimre_moderation.ban_fingerprints f using (user_id, cookie_hash)
  where s.session_id = session_key and s.user_id = subject and s.expires_at > now();
  if not found then return query select 'session_required'::text, null::timestamptz, null::uuid, false, null::text; return; end if;

  select * into matched from shimre_moderation.device_ban(subject, device.cookie_hash, device.storage_hash, device.visitor_hash, device.ip_hash);
  if found then
    return query select 'banned'::text, matched.until_at, matched.ban_id, matched.strong, device.cookie_hash;
  else
    return query select 'ok'::text, null::timestamptz, null::uuid, false, device.cookie_hash;
  end if;
end;
$$;

create function public.shimre_session_permitted()
returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and (select decision.status = 'ok' or (
      decision.status = 'session_required'
      and (select not require_verified_session from shimre_moderation.admission_policy)
    ) from shimre_moderation.session_decision(
      auth.uid(), case when (auth.jwt()->>'session_id') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then (auth.jwt()->>'session_id')::uuid end) decision);
$$;
revoke all on function public.shimre_session_permitted() from public, anon, authenticated, service_role;
grant execute on function public.shimre_session_permitted() to authenticated;

create function public.shimre_moderation_gate(
  purpose text, subject uuid, session_key uuid,
  device_cookie text, device_storage text, visitor text, network text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  matched record;
  checked_at timestamptz := now();
  rate_limit integer;
begin
  if purpose = 'check' then
    select * into matched from shimre_moderation.session_decision(subject, session_key);
    if matched.bound_cookie is not null and matched.bound_cookie is distinct from device_cookie then
      return jsonb_build_object('status', 'session_required');
    end if;
    if matched.status = 'banned' and matched.strong and subject is not null then
      perform shimre_moderation.link_ban(subject, matched.root_id);
    end if;
    return jsonb_build_object('status', matched.status, 'expiresAt', matched.until_at);
  end if;

  -- Prune on the first authentication attempt of the day. Other requests
  -- need not wait while the short maintenance transaction runs.
  if (select last_pruned_at < checked_at - interval '1 day' from shimre_moderation.maintenance)
    and pg_try_advisory_xact_lock(145008311, 2) then
    update shimre_moderation.maintenance set last_pruned_at = checked_at
    where last_pruned_at < checked_at - interval '1 day';
    if found then perform public.shimre_prune_moderation_data(); end if;
  end if;

  if purpose = 'session' then
    if subject is null or session_key is null or device_cookie is null then
      return jsonb_build_object('status', 'session_required');
    end if;
    select * into matched from shimre_moderation.current_ban(subject);
    if found then
      -- A verified stopped account can mark a newly seen browser, but must not
      -- attach an existing marker that belongs to someone else.
      if exists (select 1 from shimre_moderation.user_bans
        where id = matched.ban_id and user_id = subject)
        and not exists (select 1 from shimre_moderation.ban_fingerprints f
          where f.user_id <> subject and (f.cookie_hash = device_cookie or f.storage_hash = device_storage))
      then
        insert into shimre_moderation.ban_fingerprints(user_id, cookie_hash, storage_hash)
        values (subject, device_cookie, device_storage) on conflict do nothing;
      end if;
      return jsonb_build_object('status', 'banned', 'expiresAt', matched.until_at);
    end if;
    if exists (select 1 from public.profiles where id = subject and is_banned is true) then
      return jsonb_build_object('status', 'banned');
    end if;

    -- Refreshing a session may update observations on the same browser. A
    -- session cannot silently be moved to a different browser by supplying new IDs.
    if exists (
      select 1 from shimre_moderation.sessions s
      join shimre_moderation.ban_fingerprints f using (user_id, cookie_hash)
      where s.session_id = session_key and (s.user_id <> subject or (
        s.cookie_hash <> device_cookie and (device_storage is null or f.storage_hash is distinct from device_storage)))
    ) then
      return jsonb_build_object('status', 'session_required');
    end if;
    select * into matched from shimre_moderation.session_decision(subject, session_key);
    if matched.status = 'banned' then
      if matched.strong then perform shimre_moderation.link_ban(subject, matched.root_id); end if;
      return jsonb_build_object('status', 'banned', 'expiresAt', matched.until_at);
    end if;
  elsif purpose in ('signup', 'oauth') and network is not null then
    rate_limit := case when purpose = 'signup' then 12 else 45 end;
    insert into shimre_moderation.signup_limits as rate (ip_hash, method, used, expires_at)
    values (network, purpose, 1, checked_at + interval '15 minutes')
    on conflict (ip_hash, method) do update
    set used = case when rate.expires_at <= checked_at then 1 else rate.used + 1 end,
        expires_at = case when rate.expires_at <= checked_at then excluded.expires_at else rate.expires_at end
    where rate.expires_at <= checked_at or rate.used < rate_limit;
    if not found then return jsonb_build_object('status', 'rate_limited'); end if;
  elsif purpose not in ('login', 'signup', 'oauth') then
    return jsonb_build_object('status', 'invalid');
  end if;

  select * into matched from shimre_moderation.device_ban(subject, device_cookie, device_storage, visitor, network);
  if found then
    if purpose = 'session' and matched.strong then
      perform shimre_moderation.link_ban(subject, matched.ban_id);
    end if;
    return jsonb_build_object('status', 'banned', 'expiresAt', matched.until_at);
  end if;

  if purpose = 'session' then
    -- OAuth and direct Supabase signup can reach admission without the
    -- preflight. Limit newly created accounts, not established accounts on
    -- the same network, and count each account once across the two apps.
    if network is not null and exists (
      select 1 from auth.users where id = subject and created_at > checked_at - interval '15 minutes'
    ) then
      perform pg_advisory_xact_lock(hashtextextended('shimre:signup:' || network, 0));
      if not exists (
        select 1 from shimre_moderation.ban_fingerprints
        where user_id = subject and ip_hash = network and last_seen_at > checked_at - interval '15 minutes'
      ) and (
        select count(distinct f.user_id) from shimre_moderation.ban_fingerprints f
        join auth.users u on u.id = f.user_id
        where f.ip_hash = network and f.last_seen_at > checked_at - interval '15 minutes'
          and u.created_at > checked_at - interval '15 minutes'
      ) >= 12 then
        return jsonb_build_object('status', 'rate_limited');
      end if;
    end if;

    insert into shimre_moderation.ban_fingerprints as f
      (user_id, cookie_hash, storage_hash, visitor_hash, ip_hash, last_seen_at)
    values (subject, device_cookie, device_storage, visitor, network, checked_at)
    on conflict (user_id, cookie_hash) do update
    set storage_hash = coalesce(excluded.storage_hash, f.storage_hash),
        visitor_hash = excluded.visitor_hash, ip_hash = excluded.ip_hash, last_seen_at = excluded.last_seen_at;
    insert into shimre_moderation.sessions(session_id, user_id, cookie_hash, expires_at)
    values (session_key, subject, device_cookie, checked_at + interval '7 days')
    on conflict (session_id) do update
    set cookie_hash = excluded.cookie_hash, expires_at = excluded.expires_at
    where shimre_moderation.sessions.user_id = excluded.user_id;
    if not found then return jsonb_build_object('status', 'session_required'); end if;
  end if;
  return jsonb_build_object('status', 'ok');
end;
$$;

create function public.shimre_manage_user_ban(
  moderator uuid, subject uuid, operation text, ban_reason text, ends_at timestamptz
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target_ban uuid;
begin
  if subject is null or moderator is null or subject = moderator
    or operation is null or operation not in ('ban', 'unban')
    or not exists (select 1 from auth.users where id = subject)
    or not exists (select 1 from auth.users where id = moderator) then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform pg_advisory_xact_lock(145008311, 1);
  if operation = 'unban' then
    update shimre_moderation.user_bans set revoked_at = now()
    where user_id = subject and revoked_at is null;
    update public.profiles set is_banned = false where id = subject and is_banned is true;
    insert into shimre_moderation.audit_log(actor_id, target_id, action) values (moderator, subject, 'unban');
    return jsonb_build_object('status', 'ok');
  end if;
  if ban_reason is null or char_length(btrim(ban_reason)) not between 1 and 500
    or (ends_at is not null and ends_at <= now()) then
    return jsonb_build_object('status', 'invalid');
  end if;

  select id into target_ban from shimre_moderation.user_bans
  where user_id = subject and source_ban_id is null and revoked_at is null
    and (expires_at is null or expires_at > now())
  order by banned_at desc limit 1 for update;
  if found then
    update shimre_moderation.user_bans set reason = btrim(ban_reason), expires_at = ends_at where id = target_ban;
  else
    insert into shimre_moderation.user_bans(user_id, reason, expires_at)
    values (subject, btrim(ban_reason), ends_at) returning id into target_ban;
  end if;
  -- The time-aware record now owns the outcome, including when the ban expires.
  update public.profiles set is_banned = false where id = subject and is_banned is true;
  perform shimre_moderation.close_weet_rooms(subject);
  insert into shimre_moderation.audit_log(actor_id, target_id, ban_id, action) values (moderator, subject, target_ban, 'ban');
  return jsonb_build_object('status', 'ok', 'banId', target_ban, 'expiresAt', ends_at);
end;
$$;

create function public.shimre_prune_moderation_data()
returns void language sql security definer set search_path = '' as $$
  delete from shimre_moderation.sessions where expires_at <= now();
  delete from shimre_moderation.signup_limits where expires_at <= now();
  delete from shimre_moderation.ban_fingerprints
  where last_seen_at <= now() - interval '180 days'
    or (last_seen_at <= now() - interval '90 days' and not exists (
      select 1 from shimre_moderation.current_ban(user_id)
    ));
$$;

revoke all on all functions in schema shimre_moderation from public, anon, authenticated, service_role;
revoke all on function public.shimre_moderation_gate(text,uuid,uuid,text,text,text,text),
  public.shimre_manage_user_ban(uuid,uuid,text,text,timestamptz), public.shimre_prune_moderation_data()
  from public, anon, authenticated, service_role;
grant execute on function public.shimre_moderation_gate(text,uuid,uuid,text,text,text,text),
  public.shimre_manage_user_ban(uuid,uuid,text,text,timestamptz), public.shimre_prune_moderation_data()
  to service_role;

-- WENOW uses Supabase directly for comments, follows, settings, notifications
-- and media uploads. Only those project-specific policies inherit admission.
do $$
declare
  item text;
begin
  foreach item in array array['wenow_user_settings', 'wenow_posts', 'wenow_post_comments',
    'wenow_follows', 'wenow_ai_reports', 'wenow_remo_threads', 'wenow_remo_messages',
    'wenow_notifications', 'wenow_boost_usage'] loop
    execute format('create policy shimre_verified_session on public.%I as restrictive for all to authenticated
      using ((select public.shimre_session_permitted()))
      with check ((select public.shimre_session_permitted()))', item);
  end loop;
end;
$$;

create policy shimre_verified_media_upload on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'wenow-media' or (select public.shimre_session_permitted()));
create policy shimre_verified_media_delete on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'wenow-media' or (select public.shimre_session_permitted()));
create policy shimre_verified_media_read on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'wenow-media' or (select public.shimre_session_permitted()));

-- Preserve the existing function bodies in an unexposed schema. The public
-- wrappers enforce admission before calling them with the original JWT.
alter function public.wenow_increment_view_count(uuid) set schema shimre_moderation;
alter function public.wenow_choose_post_lifecycle(uuid,text) set schema shimre_moderation;
alter function public.wenow_transition_own_expired_posts() set schema shimre_moderation;
revoke all on function shimre_moderation.wenow_increment_view_count(uuid),
  shimre_moderation.wenow_choose_post_lifecycle(uuid,text), shimre_moderation.wenow_transition_own_expired_posts()
  from public, anon, authenticated, service_role;

create function public.wenow_increment_view_count(target_post_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.shimre_session_permitted() then raise exception 'session_not_permitted' using errcode = '42501'; end if;
  perform shimre_moderation.wenow_increment_view_count(target_post_id);
end;
$$;
create function public.wenow_choose_post_lifecycle(target_post_id uuid, selected_choice text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.shimre_session_permitted() then raise exception 'session_not_permitted' using errcode = '42501'; end if;
  return shimre_moderation.wenow_choose_post_lifecycle(target_post_id, selected_choice);
end;
$$;
create function public.wenow_transition_own_expired_posts()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.shimre_session_permitted() then raise exception 'session_not_permitted' using errcode = '42501'; end if;
  perform shimre_moderation.wenow_transition_own_expired_posts();
end;
$$;
revoke all on function public.wenow_increment_view_count(uuid),
  public.wenow_choose_post_lifecycle(uuid,text), public.wenow_transition_own_expired_posts()
  from public, anon, authenticated, service_role;
grant execute on function public.wenow_increment_view_count(uuid),
  public.wenow_choose_post_lifecycle(uuid,text), public.wenow_transition_own_expired_posts() to authenticated;

commit;
