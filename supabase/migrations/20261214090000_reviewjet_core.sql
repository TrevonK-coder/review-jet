-- ReviewJet core schema.
-- Lives in the shared Supabase project (with TrendSync and GTB), so every object uses an rj_ prefix.
-- Safe to re-run. Apply only with Trev's OK.
--
-- Security model
--   * A business owns customers, messages, links, clicks and opt-outs. Members of a business
--     (rj_members) can read them; RLS denies everyone else.
--   * Sending, opt-outs from STOP, click logging and Twilio credentials are written only by the
--     Vercel functions with the service-role key. Browsers can never read Twilio credentials.
--   * Accounts are invite-only (rj_invites), like TrendSync. See the auth section at the bottom.

-- ---------------------------------------------------------------- tables
create table if not exists public.rj_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.rj_invites (
  email text primary key check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  business_name text not null check (length(business_name) between 1 and 120),
  plan text not null default 'standard' check (plan in ('standard', 'pro')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.rj_businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  place_id text check (place_id is null or place_id ~ '^[A-Za-z0-9_-]{10,255}$'),
  timezone text not null default 'America/Toronto' check (length(timezone) between 3 and 64),
  plan text not null default 'standard' check (plan in ('standard', 'pro')),
  review_template text not null default 'Hi [Customer Name], thanks for choosing [Business Name]! Could you leave us a quick Google review? [Link]'
    check (length(review_template) between 10 and 400),
  -- CASL: every text must say who sent it and how to reach them. Appended to each message.
  contact_line text check (contact_line is null or length(contact_line) <= 100),
  offer_url text check (offer_url is null or offer_url ~ '^https://[^[:space:]<>"'']{4,400}$'),
  offer_template text not null default 'Hi [Customer Name]! Thanks for coming back to [Business Name]. Here is a thank-you offer for your next visit: [Link]'
    check (length(offer_template) between 10 and 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rj_members (
  business_id uuid not null references public.rj_businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index if not exists rj_members_user_idx on public.rj_members (user_id);

-- Twilio credentials. No browser access at all: RLS on, no policies, privileges revoked.
-- auth_token_enc is AES-256-GCM ciphertext made by the Vercel function with RJ_ENCRYPTION_KEY.
create table if not exists public.rj_twilio (
  business_id uuid primary key references public.rj_businesses(id) on delete cascade,
  account_sid text not null check (account_sid ~ '^AC[0-9a-f]{32}$'),
  messaging_service_sid text not null unique check (messaging_service_sid ~ '^MG[0-9a-f]{32}$'),
  auth_token_enc text not null,
  verified_at timestamptz not null default now()
);

create table if not exists public.rj_customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.rj_businesses(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  phone text not null check (phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),  -- E.164, Canada/US only for now
  service text check (service is null or length(service) <= 160),
  visit_count integer not null default 1 check (visit_count >= 1),
  last_visit_at timestamptz not null default now(),
  -- Consent (CASL / TCPA). express = the customer agreed to texts; implied = existing business
  -- relationship (CASL: a purchase in the last 2 years). Offers need express consent.
  consent text not null check (consent in ('express', 'implied')),
  consent_note text check (consent_note is null or length(consent_note) <= 300),
  consent_at timestamptz not null default now(),
  consent_by uuid references auth.users(id) on delete set null default auth.uid(),
  opted_out_at timestamptz,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'follow_up_sent', 'offer_sent', 'replied', 'opted_out', 'failed')),
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, phone)
);
create index if not exists rj_customers_business_idx on public.rj_customers (business_id, last_visit_at desc);

create table if not exists public.rj_messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.rj_businesses(id) on delete cascade,
  customer_id uuid references public.rj_customers(id) on delete set null,
  kind text not null check (kind in ('review', 'followup', 'offer')),
  body text not null,
  twilio_sid text unique,
  status text not null default 'queued',
  error_code integer,
  sent_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rj_messages_business_idx on public.rj_messages (business_id, created_at desc);
create index if not exists rj_messages_customer_idx on public.rj_messages (customer_id, created_at desc);

-- Short review/offer links: https://<app>/r/<code> -> target_url, counted in rj_clicks.
create table if not exists public.rj_links (
  code text primary key check (code ~ '^[A-Za-z0-9]{8,16}$'),
  business_id uuid not null references public.rj_businesses(id) on delete cascade,
  customer_id uuid references public.rj_customers(id) on delete set null,
  message_id uuid references public.rj_messages(id) on delete set null,
  kind text not null check (kind in ('review', 'followup', 'offer')),
  target_url text not null check (target_url ~ '^https://'),
  click_count integer not null default 0,
  first_clicked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists rj_links_business_idx on public.rj_links (business_id, created_at desc);

-- One row per click. No IP address or user agent is stored.
create table if not exists public.rj_clicks (
  id bigint generated always as identity primary key,
  code text not null references public.rj_links(code) on delete cascade,
  business_id uuid not null references public.rj_businesses(id) on delete cascade,
  clicked_at timestamptz not null default now()
);
create index if not exists rj_clicks_business_idx on public.rj_clicks (business_id, clicked_at desc);

-- Opt-outs survive deleting and re-adding a customer.
create table if not exists public.rj_opt_outs (
  business_id uuid not null references public.rj_businesses(id) on delete cascade,
  phone text not null,
  source text not null check (source in ('stop_keyword', 'carrier', 'manual')),
  created_at timestamptz not null default now(),
  primary key (business_id, phone)
);

-- ---------------------------------------------------------------- helpers
create or replace function public.rj_is_member(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rj_members m where m.business_id = bid and m.user_id = auth.uid());
$$;

create or replace function public.rj_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rj_admins a where a.user_id = auth.uid());
$$;

create or replace function public.rj_touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- Reject unknown time zones (the send function uses it for quiet hours).
create or replace function public.rj_check_business() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform now() at time zone new.timezone;
  if tg_op = 'UPDATE' and new.plan is distinct from old.plan and current_user in ('authenticated', 'anon') then
    raise exception 'Plans are changed by Glad To Build';
  end if;
  new.updated_at := now();
  return new;
end $$;

-- A new customer whose number opted out before is born opted out.
create or replace function public.rj_customer_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.rj_opt_outs o where o.business_id = new.business_id and o.phone = new.phone) then
    new.opted_out_at := coalesce(new.opted_out_at, now());
    new.status := 'opted_out';
  end if;
  return new;
end $$;

-- A manual opt-out (customer asked in person) marks the customer too.
create or replace function public.rj_apply_opt_out() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.rj_customers
     set opted_out_at = coalesce(opted_out_at, new.created_at), status = 'opted_out', updated_at = now()
   where business_id = new.business_id and phone = new.phone;
  return new;
end $$;

drop trigger if exists rj_businesses_check on public.rj_businesses;
create trigger rj_businesses_check before insert or update on public.rj_businesses
  for each row execute function public.rj_check_business();
drop trigger if exists rj_customers_defaults on public.rj_customers;
create trigger rj_customers_defaults before insert on public.rj_customers
  for each row execute function public.rj_customer_defaults();
drop trigger if exists rj_customers_touch on public.rj_customers;
create trigger rj_customers_touch before update on public.rj_customers
  for each row execute function public.rj_touch();
drop trigger if exists rj_messages_touch on public.rj_messages;
create trigger rj_messages_touch before update on public.rj_messages
  for each row execute function public.rj_touch();
drop trigger if exists rj_opt_outs_apply on public.rj_opt_outs;
create trigger rj_opt_outs_apply after insert on public.rj_opt_outs
  for each row execute function public.rj_apply_opt_out();

-- ---------------------------------------------------------------- RPCs
-- Called after sign-in: turns the caller's invite into a business they own.
create or replace function public.rj_claim_invite() returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.rj_invites; bid uuid;
begin
  if auth.uid() is null then return null; end if;
  select m.business_id into bid from public.rj_members m where m.user_id = auth.uid() order by m.created_at limit 1;
  if bid is not null then return bid; end if;
  select * into inv from public.rj_invites where email = lower(auth.jwt() ->> 'email');
  if inv.email is null then return null; end if;
  insert into public.rj_businesses (name, plan) values (inv.business_name, inv.plan) returning id into bid;
  insert into public.rj_members (business_id, user_id, role) values (bid, auth.uid(), 'owner');
  delete from public.rj_invites where email = inv.email;
  return bid;
end $$;

-- Add a customer, or count a repeat visit if the number is already on file.
create or replace function public.rj_record_visit(
  p_business uuid, p_name text, p_phone text, p_service text, p_consent text, p_consent_note text
) returns public.rj_customers
language plpgsql security definer set search_path = '' as $$
declare c public.rj_customers;
begin
  if not public.rj_is_member(p_business) then raise exception 'Not a member of this business'; end if;
  insert into public.rj_customers (business_id, name, phone, service, consent, consent_note, consent_by)
  values (p_business, trim(p_name), p_phone, nullif(trim(p_service), ''), p_consent, nullif(trim(p_consent_note), ''), auth.uid())
  on conflict (business_id, phone) do update set
    name = excluded.name,
    service = coalesce(excluded.service, rj_customers.service),
    visit_count = rj_customers.visit_count + 1,
    last_visit_at = now(),
    -- express consent is never downgraded by a later visit
    consent = case when rj_customers.consent = 'express' then 'express' else excluded.consent end,
    consent_note = coalesce(excluded.consent_note, rj_customers.consent_note),
    consent_at = case when excluded.consent = 'express' and rj_customers.consent <> 'express' then now() else rj_customers.consent_at end,
    status = case when rj_customers.opted_out_at is null then 'pending' else 'opted_out' end
  returning * into c;
  return c;
end $$;

-- Twilio connection status for the settings page, without any secret.
create or replace function public.rj_twilio_status(p_business uuid)
returns table (account_sid_hint text, messaging_service_sid text, verified_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select 'AC…' || right(t.account_sid, 4), t.messaging_service_sid, t.verified_at
    from public.rj_twilio t
   where t.business_id = p_business and public.rj_is_member(p_business);
$$;

-- Server only (service role): count a click and return where to send the visitor.
create or replace function public.rj_log_click(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare l public.rj_links;
begin
  update public.rj_links
     set click_count = click_count + 1, first_clicked_at = coalesce(first_clicked_at, now())
   where code = p_code
  returning * into l;
  if l.code is null then return null; end if;
  insert into public.rj_clicks (code, business_id) values (l.code, l.business_id);
  return l.target_url;
end $$;
revoke all on function public.rj_log_click(text) from public, anon, authenticated;
grant execute on function public.rj_log_click(text) to service_role;

-- ---------------------------------------------------------------- RLS
alter table public.rj_admins enable row level security;
alter table public.rj_invites enable row level security;
alter table public.rj_businesses enable row level security;
alter table public.rj_members enable row level security;
alter table public.rj_twilio enable row level security;
alter table public.rj_customers enable row level security;
alter table public.rj_messages enable row level security;
alter table public.rj_links enable row level security;
alter table public.rj_clicks enable row level security;
alter table public.rj_opt_outs enable row level security;

-- Start from nothing, then grant only what the app needs.
revoke all on public.rj_admins, public.rj_invites, public.rj_businesses, public.rj_members, public.rj_twilio,
  public.rj_customers, public.rj_messages, public.rj_links, public.rj_clicks, public.rj_opt_outs from anon, authenticated;

grant select on public.rj_admins to authenticated;
grant select, insert, delete on public.rj_invites to authenticated;
grant select on public.rj_businesses to authenticated;
grant update (name, place_id, timezone, contact_line, offer_url, review_template, offer_template) on public.rj_businesses to authenticated;
grant select on public.rj_members to authenticated;
grant select, delete on public.rj_customers to authenticated;
grant update (name, service, consent, consent_note, consent_at) on public.rj_customers to authenticated;
grant select on public.rj_messages, public.rj_links, public.rj_clicks to authenticated;
grant select, insert on public.rj_opt_outs to authenticated;

drop policy if exists rj_admins_self on public.rj_admins;
create policy rj_admins_self on public.rj_admins for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists rj_invites_admin on public.rj_invites;
create policy rj_invites_admin on public.rj_invites for all to authenticated
  using ((select public.rj_is_admin())) with check ((select public.rj_is_admin()) and created_by = (select auth.uid()));

drop policy if exists rj_businesses_read on public.rj_businesses;
create policy rj_businesses_read on public.rj_businesses for select to authenticated using (public.rj_is_member(id));
drop policy if exists rj_businesses_owner_update on public.rj_businesses;
create policy rj_businesses_owner_update on public.rj_businesses for update to authenticated
  using (exists (select 1 from public.rj_members m where m.business_id = id and m.user_id = (select auth.uid()) and m.role = 'owner'))
  with check (true);

drop policy if exists rj_members_read on public.rj_members;
create policy rj_members_read on public.rj_members for select to authenticated using (public.rj_is_member(business_id));

drop policy if exists rj_customers_read on public.rj_customers;
create policy rj_customers_read on public.rj_customers for select to authenticated using (public.rj_is_member(business_id));
drop policy if exists rj_customers_update on public.rj_customers;
create policy rj_customers_update on public.rj_customers for update to authenticated
  using (public.rj_is_member(business_id)) with check (public.rj_is_member(business_id));
drop policy if exists rj_customers_delete on public.rj_customers;
create policy rj_customers_delete on public.rj_customers for delete to authenticated using (public.rj_is_member(business_id));

drop policy if exists rj_messages_read on public.rj_messages;
create policy rj_messages_read on public.rj_messages for select to authenticated using (public.rj_is_member(business_id));
drop policy if exists rj_links_read on public.rj_links;
create policy rj_links_read on public.rj_links for select to authenticated using (public.rj_is_member(business_id));
drop policy if exists rj_clicks_read on public.rj_clicks;
create policy rj_clicks_read on public.rj_clicks for select to authenticated using (public.rj_is_member(business_id));

drop policy if exists rj_opt_outs_read on public.rj_opt_outs;
create policy rj_opt_outs_read on public.rj_opt_outs for select to authenticated using (public.rj_is_member(business_id));
drop policy if exists rj_opt_outs_manual on public.rj_opt_outs;
create policy rj_opt_outs_manual on public.rj_opt_outs for insert to authenticated
  with check (public.rj_is_member(business_id) and source = 'manual');

revoke all on function public.rj_is_member(uuid), public.rj_is_admin(), public.rj_claim_invite(),
  public.rj_record_visit(uuid, text, text, text, text, text), public.rj_twilio_status(uuid) from public, anon;
grant execute on function public.rj_is_member(uuid), public.rj_is_admin(), public.rj_claim_invite(),
  public.rj_record_visit(uuid, text, text, text, text, text), public.rj_twilio_status(uuid) to authenticated;
revoke all on function public.rj_customer_defaults(), public.rj_apply_opt_out(), public.rj_check_business(), public.rj_touch()
  from public, anon, authenticated;

-- ---------------------------------------------------------------- shared sign-up (TrendSync triggers)
-- The shared project only lets invited emails sign up (ts_check_invite) and turns every new
-- account into a TrendSync team member (ts_create_profile). ReviewJet clients must NOT become
-- TrendSync editors, so:
--   * ts_check_invite also accepts an email on rj_invites;
--   * ts_create_profile only makes a TrendSync profile when there is a TrendSync invite.
-- Keep these two in step with trendsync/schema.sql.
create or replace function public.ts_check_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.invites where email = lower(new.email))
     and not exists (select 1 from public.rj_invites where email = lower(new.email)) then
    raise exception 'This email has not been invited';
  end if;
  return new;
end $$;

create or replace function public.ts_create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare inv public.invites;
begin
  select * into inv from public.invites where email = lower(new.email);
  if inv.email is null then
    return new;  -- not a TrendSync invite (for example a ReviewJet client): no TrendSync profile
  end if;
  insert into public.team (id, name, role, color, initials, role_level, email, auth_id)
  values ('team-' || left(new.id::text, 8),
          coalesce(nullif(inv.name, ''), split_part(new.email, '@', 1)),
          coalesce(nullif(inv.role, ''), 'Video Editor'),
          coalesce(nullif(inv.color, ''), '#8b5cf6'),
          coalesce(nullif(inv.initials, ''), upper(left(coalesce(nullif(inv.name, ''), new.email), 2))),
          coalesce(inv.role_level, 'editor'),
          lower(new.email), new.id);
  delete from public.invites where email = lower(new.email);
  return new;
end $$;
revoke all on function public.ts_check_invite(), public.ts_create_profile() from public, anon, authenticated;

-- ---------------------------------------------------------------- first admin
-- Run once by hand in the SQL editor, with your own email (not committed here):
--   insert into public.rj_admins (user_id) select id from auth.users where email = '<your email>';
