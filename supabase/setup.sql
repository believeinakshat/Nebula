-- Sila's database. Run it once in the SQL editor of a new Supabase project.
-- The rules live here, not in the website, so changing the page in a browser can't get around them.
begin;

create schema app; -- helpers the website can't call directly

-- In here an agency is any company, a buyer is anyone it sells to, a listing is what it sells, and a viewing is a meeting with a buyer.
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 28),
  plan text not null default 'starter' check (plan in ('starter', 'growth', 'scale')),
  state text not null default 'waiting' check (state in ('waiting', 'active', 'paused')),
  type text not null default 'general' check (type in ('general', 'homes')), -- set once: it decides the words and the matching
  features jsonb not null default '["Delivery", "Installation", "Warranty", "Monthly payments"]', -- what their products can have. Real estate has its own fixed list
  fee numeric not null default 2 check (fee between 0.5 and 10),
  targets jsonb not null default '{"calls": 3, "viewings": 2, "offers": 1}',
  created_at timestamptz not null default now()
);
create table public.members (
  id uuid primary key default gen_random_uuid(),
  agency uuid not null references public.agencies on delete cascade,
  user_id uuid unique references auth.users on delete set null,
  email text not null check (char_length(email) <= 254),
  name text not null check (char_length(btrim(name)) between 1 and 20),
  role text not null check (role in ('agent', 'admin')),
  owner boolean not null default false check (not owner or role = 'admin'),
  state text not null default 'invited' check (state in ('active', 'invited', 'paused')),
  can text[] not null default '{add,deal}' check (can <@ '{add,deal,listings,seeAll,export}'::text[]),
  created_at timestamptz not null default now()
);
create unique index on public.members (agency, lower(name));
create unique index on public.members (agency, lower(email));
create unique index on public.members (agency) where owner;
create index on public.members (lower(email));

create table public.staff (user_id uuid primary key references auth.users on delete cascade); -- the platform team

-- Buyers, listings, tasks and viewings keep their details in `body`. `v` goes up with each change, so two people can't overwrite each other unseen.
create table public.listings (
  agency uuid not null references public.agencies on delete cascade, id text not null check (char_length(id) <= 64),
  body jsonb not null, v int not null default 1, made_by uuid default auth.uid(), made_at timestamptz not null default now(),
  primary key (agency, id)
);
create table public.buyers (like public.listings including all, agent text generated always as (body ->> 'agent') stored,
  foreign key (agency) references public.agencies on delete cascade);
create index on public.buyers (agency, agent);
create table public.tasks (like public.listings including all, buyer text not null generated always as (body ->> 'buyer') stored,
  foreign key (agency, buyer) references public.buyers on delete cascade);
create index on public.tasks (agency, buyer);
create table public.viewings (like public.listings including all, buyer text not null generated always as (body ->> 'buyer') stored, listing text generated always as (nullif(body ->> 'listing', '')) stored,
  foreign key (agency, buyer) references public.buyers on delete cascade, foreign key (agency, listing) references public.listings on delete cascade);
create index on public.viewings (agency, buyer);
create index on public.viewings (agency, listing);

-- Who is asking. Paused people, and everyone in a paused or waiting agency, get nothing.
create function app.me() returns public.members language sql stable security definer set search_path = '' as $$
  select m from public.members m join public.agencies a on a.id = m.agency
  where m.user_id = auth.uid() and m.state = 'active' and a.state = 'active' $$;
create function app.agency() returns uuid language sql stable security definer set search_path = '' as $$ select (app.me()).agency $$;
create function app.name() returns text language sql stable security definer set search_path = '' as $$ select (app.me()).name $$;
create function app.admin() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((app.me()).role = 'admin', false) $$;
create function app.owner() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((app.me()).owner, false) $$;
create function app.may(what text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((app.me()).role = 'admin' or what = any ((app.me()).can), false) $$;
create function app.staff() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.staff where user_id = auth.uid()) $$;
create function app.seats(plan text) returns int language sql immutable set search_path = '' as $$
  select case plan when 'starter' then 3 when 'growth' then 10 else 40 end $$;
/* Locks the agency first, so two invites at once can't share the last seat. */
create function app.room(a uuid) returns int language plpgsql security definer set search_path = '' as $$
declare p text; begin
  select plan into p from public.agencies where id = a for update;
  return app.seats(p) - (select count(*) from public.members where agency = a and state <> 'paused');
end $$;
create function app.deals(body jsonb) returns bigint language sql immutable set search_path = '' as $$
  select count(*) from jsonb_array_elements(body -> 'log') e where e ->> 'kind' = 'deal' $$;

alter table public.agencies enable row level security;
alter table public.members enable row level security;
alter table public.staff enable row level security;
alter table public.listings enable row level security;
alter table public.buyers enable row level security;
alter table public.tasks enable row level security;
alter table public.viewings enable row level security;

create policy "see own agency" on public.agencies for select to authenticated using (id = (select app.agency()));
create policy "admins change it" on public.agencies for update to authenticated using (id = (select app.agency()) and (select app.admin()));
create policy "see the team" on public.members for select to authenticated using (agency = (select app.agency()));
create policy "admins change people" on public.members for update to authenticated using (agency = (select app.agency()) and (select app.admin()));

create policy "see homes" on public.listings for select to authenticated using (agency = (select app.agency()));
create policy "add homes" on public.listings for insert to authenticated with check (agency = (select app.agency()) and (select app.may('listings')));
create policy "change homes" on public.listings for update to authenticated using (agency = (select app.agency()));
create policy "remove homes" on public.listings for delete to authenticated using (agency = (select app.agency()) and ((select app.admin())
  or ((select app.may('listings')) and made_by = (select auth.uid()) and made_at > now() - interval '10 minutes')));

create policy "see buyers" on public.buyers for select to authenticated using (agency = (select app.agency()) and ((select app.may('seeAll')) or agent = (select app.name())));
create policy "add buyers" on public.buyers for insert to authenticated with check (agency = (select app.agency()) and (select app.may('add')));
create policy "change buyers" on public.buyers for update to authenticated using (agency = (select app.agency()) and ((select app.may('seeAll')) or agent = (select app.name())));
-- Agents can only take back a buyer they just added, which is what Undo does.
create policy "remove buyers" on public.buyers for delete to authenticated using (agency = (select app.agency()) and ((select app.admin())
  or (agent = (select app.name()) and made_by = (select auth.uid()) and made_at > now() - interval '10 minutes')));

-- Plans follow their buyer: whoever can see the buyer can see and change them.
create policy "plans" on public.tasks for all to authenticated using (agency = (select app.agency()) and exists (select from public.buyers b where b.agency = tasks.agency and b.id = tasks.buyer));
create policy "viewings" on public.viewings for all to authenticated using (agency = (select app.agency()) and exists (select from public.buyers b where b.agency = viewings.agency and b.id = viewings.buyer));

-- Checks on what is being changed. They only apply to people, not to the functions below.
create function app.person() returns boolean language sql stable set search_path = '' as $$ select current_user in ('authenticated', 'anon') $$;
create function app.check_row() returns trigger language plpgsql set search_path = '' as $$ begin
  if jsonb_typeof(new.body) <> 'object' or new.body ->> 'id' is distinct from new.id or octet_length(new.body::text) > 60000 then raise exception 'That entry isn''t valid.'; end if;
  if tg_op = 'UPDATE' then new.v := old.v + 1; end if;
  return new;
end $$;
create function app.check_buyer() returns trigger language plpgsql set search_path = '' as $$
declare agent text := new.body ->> 'agent'; begin
  if coalesce(btrim(new.body ->> 'name'), '') = '' or jsonb_typeof(new.body -> 'log') is distinct from 'array' or jsonb_array_length(new.body -> 'log') = 0
    or exists (select from jsonb_array_elements(new.body -> 'log') e where jsonb_typeof(e -> 'at') is distinct from 'number' or (e ->> 'at')::numeric not between 0 and 9e12
      or coalesce(e ->> 'kind', '') not in ('new', 'call', 'viewing', 'offer', 'deal', 'lost'))
    or (jsonb_typeof(new.body -> 'wait') = 'object' and (jsonb_typeof(new.body #> '{wait,until}') is distinct from 'number' or (new.body #>> '{wait,until}')::numeric not between 0 and 9e12))
  then raise exception 'That person isn''t valid.'; end if;
  if not app.person() then return new; end if;
  if agent is not null and not exists (select from public.members m where m.agency = new.agency and m.name = agent) then raise exception 'Nobody called % is on the team.', agent; end if;
  if not app.admin() then
    if tg_op = 'INSERT' and agent is distinct from app.name() then raise exception 'You can only add people for yourself.'; end if;
    if tg_op = 'UPDATE' and agent is distinct from old.body ->> 'agent' then raise exception 'Only an admin can move this to someone else.'; end if;
  end if;
  if not app.may('deal') and app.deals(new.body) > (case when tg_op = 'UPDATE' then app.deals(old.body) else 0 end) then raise exception 'Only your admin can record a deal.'; end if;
  return new;
end $$;
create function app.check_listing() returns trigger language plpgsql set search_path = '' as $$ begin
  -- Anyone may ask for a check. Everything else needs the "Add and update" switch.
  if app.person() and not app.may('listings') and (new.body - 'asked' <> old.body - 'asked' or new.body ->> 'asked' is distinct from app.name()) then raise exception 'You can''t change what''s on offer.'; end if;
  return new;
end $$;
create function app.check_agency() returns trigger language plpgsql set search_path = '' as $$ begin
  if jsonb_typeof(new.targets) <> 'object' or exists (select from unnest(array['calls', 'viewings', 'offers']) k
    where jsonb_typeof(new.targets -> k) is distinct from 'number' or (new.targets ->> k)::numeric not between 1 and 99) then raise exception 'Targets go from 1 to 99.'; end if;
  if jsonb_typeof(new.features) <> 'array' or jsonb_array_length(new.features) > 8 or exists (select from jsonb_array_elements(new.features) f where jsonb_typeof(f) <> 'string' or char_length(btrim(f #>> '{}')) not between 1 and 28)
    then raise exception 'List up to 8 features, each up to 28 letters.'; end if;
  if new.plan <> old.plan then
    if app.person() and not app.owner() then raise exception 'Only the owner can change the plan.'; end if;
    if (select count(*) from public.members m where m.agency = new.id and m.state <> 'paused') > app.seats(new.plan) then raise exception 'That plan has too few seats.'; end if;
  end if;
  return new;
end $$;
create function app.check_member() returns trigger language plpgsql set search_path = '' as $$ begin
  if not app.person() then return new; end if;
  if old.owner then raise exception 'The owner''s access can''t be changed.'; end if;
  if old.id = (app.me()).id then raise exception 'Ask another admin to change your own access.'; end if;
  if new.state = 'active' and old.user_id is null then new.state := 'invited'; end if; -- only they can accept the invite
  if new.state = 'invited' and old.user_id is not null then new.state := 'active'; end if;
  if old.state = 'paused' and new.state <> 'paused' and app.room(old.agency) < 1 then raise exception 'Every seat is taken.'; end if;
  return new;
end $$;
create trigger a_row before insert or update on public.listings for each row execute function app.check_row();
create trigger a_row before insert or update on public.buyers for each row execute function app.check_row();
create trigger a_row before insert or update on public.tasks for each row execute function app.check_row();
create trigger a_row before insert or update on public.viewings for each row execute function app.check_row();
create trigger b_buyer before insert or update on public.buyers for each row execute function app.check_buyer();
create trigger b_listing before update on public.listings for each row execute function app.check_listing();
create trigger b_agency before update on public.agencies for each row execute function app.check_agency();
create trigger b_member before update on public.members for each row execute function app.check_member();

/* The signed-in email, but only once they've proved it's theirs. */
create function app.email() returns text language sql stable security definer set search_path = '' as $$
  select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null $$;

/* What the screen needs before anything else: who you are, your agency, and any invites. */
create function app.who() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'staff', app.staff(),
    'me', (select jsonb_build_object('id', m.id, 'name', m.name, 'role', m.role, 'owner', m.owner, 'state', m.state, 'can', m.can) from public.members m where m.user_id = auth.uid()),
    'agency', (select jsonb_build_object('name', a.name, 'plan', a.plan, 'state', a.state, 'fee', a.fee, 'targets', a.targets, 'type', a.type, 'features', a.features) from public.agencies a join public.members m on m.agency = a.id where m.user_id = auth.uid()),
    'emails', case when app.admin() then (select jsonb_object_agg(m.id, m.email) from public.members m where m.agency = app.agency()) end,
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'agency', a.name, 'type', a.type, 'name', m.name, 'role', m.role) order by m.created_at), '[]')
      from public.members m join public.agencies a on a.id = m.agency where m.user_id is null and m.state = 'invited' and lower(m.email) = app.email())) $$;

/* Everything the person may see, in one go. It runs as them, so the policies above decide what comes back. */
create function public.load() returns jsonb language sql stable set search_path = '' as $$
  select app.who() || jsonb_build_object(
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'role', role, 'owner', owner, 'state', state, 'can', can) order by created_at), '[]') from public.members),
    'buyers', (select coalesce(jsonb_agg(jsonb_build_object('v', v, 'body', body) order by made_at, id), '[]') from public.buyers),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('v', v, 'body', body) order by made_at, id), '[]') from public.tasks),
    'viewings', (select coalesce(jsonb_agg(jsonb_build_object('v', v, 'body', body) order by made_at, id), '[]') from public.viewings),
    'listings', (select coalesce(jsonb_agg(jsonb_build_object('v', v, 'body', body) order by made_at desc, id), '[]') from public.listings)) $$;

/* Saves a set of changes: all of them or none. It also runs as the person. `v` is the version they were looking at, and no body means remove. */
create function public.save(changes jsonb) returns void language plpgsql set search_path = '' as $$
declare a uuid := app.agency(); c record; n int; begin
  if a is null then raise exception 'You can''t change anything right now.'; end if;
  if jsonb_typeof(changes) <> 'array' or jsonb_array_length(changes) > 20000 then raise exception 'Too many changes at once.'; end if;
  for c in
    select x ->> 't' as t, x ->> 'id' as id, (x ->> 'v')::int as v, nullif(x -> 'body', 'null') as body from jsonb_array_elements(changes) x
    order by nullif(x -> 'body', 'null') is null, -- removals last, and plans before the buyer they belong to
      array_position(array['agency', 'members', 'listings', 'buyers', 'tasks', 'viewings'], x ->> 't') * case when nullif(x -> 'body', 'null') is null then -1 else 1 end
  loop
    if c.t = 'agency' then
      update public.agencies set name = btrim(c.body ->> 'name'), plan = c.body ->> 'plan', fee = (c.body ->> 'fee')::numeric, targets = c.body -> 'targets', features = c.body -> 'features' where id = a;
    elsif c.t = 'members' then
      update public.members set role = c.body ->> 'role', state = c.body ->> 'state', can = array(select jsonb_array_elements_text(c.body -> 'can')) where id = c.id::uuid;
    elsif c.t in ('listings', 'buyers', 'tasks', 'viewings') then
      if c.body is null then execute format('delete from public.%I where agency = $1 and id = $2 and v = $3', c.t) using a, c.id, c.v;
      elsif c.v is null then execute format('insert into public.%I (agency, id, body) values ($1, $2, $3)', c.t) using a, c.id, c.body;
      else execute format('update public.%I set body = $3 where agency = $1 and id = $2 and v = $4', c.t) using a, c.id, c.body, c.v; end if;
    else raise exception 'Unknown change.'; end if;
    get diagnostics n = row_count;
    if n = 0 then raise exception using errcode = 'SL409', message = 'Someone else changed this first, or you no longer have access.'; end if;
  end loop;
end $$;

/* A new agency waits until the platform team approves it. */
create function public.start_agency(agency_name text, person text, business text) returns void language plpgsql security definer set search_path = '' as $$
declare a uuid; begin
  if app.email() is null then raise exception 'Confirm your email first.'; end if;
  if exists (select from public.members where user_id = auth.uid()) then raise exception 'You''re already on a team.'; end if;
  insert into public.agencies (name, type) values (btrim(agency_name), business) returning id into a;
  insert into public.members (agency, user_id, email, name, role, owner, state) values (a, auth.uid(), app.email(), btrim(person), 'admin', true, 'active');
end $$;
create function public.invite(person text, address text, as_role text) returns void language plpgsql security definer set search_path = '' as $$ begin
  if not app.admin() then raise exception 'Only an admin can invite people.'; end if;
  if address !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'That email doesn''t look right.'; end if;
  if app.room(app.agency()) < 1 then raise exception 'Every seat is taken.'; end if;
  if exists (select from public.members where agency = app.agency() and lower(name) = lower(btrim(person))) then raise exception 'That name is taken.'; end if;
  if exists (select from public.members where agency = app.agency() and lower(email) = lower(btrim(address))) then raise exception 'That email is already on the team.'; end if;
  insert into public.members (agency, email, name, role) values (app.agency(), lower(btrim(address)), btrim(person), as_role);
end $$;
create function public.join_agency(invite uuid) returns void language plpgsql security definer set search_path = '' as $$ begin
  if exists (select from public.members where user_id = auth.uid()) then raise exception 'You''re already on a team.'; end if;
  update public.members set user_id = auth.uid(), state = 'active' where id = invite and user_id is null and state = 'invited' and lower(email) = app.email();
  if not found then raise exception 'That invite isn''t there any more. Ask your admin for a new one.'; end if;
end $$;

/* The platform team gets totals. No buyer, agent name, budget or email ever leaves this function. */
create function public.platform() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Dubai')::date; begin
  if not app.staff() then raise exception 'Only the platform team can see this.'; end if;
  return (with b as (
      select x.agency, app.deals(x.body) > 0 as deal, exists (select from jsonb_array_elements(x.body -> 'log') e where e ->> 'kind' = 'lost') as lost,
        today - ((select to_timestamp(max((e ->> 'at')::numeric)::float8 / 1000) from jsonb_array_elements(x.body -> 'log') e) at time zone 'Asia/Dubai')::date as days,
        exists (select from jsonb_array_elements(x.body -> 'log') e where e ->> 'kind' in ('call', 'viewing', 'offer')) as spoke,
        coalesce((to_timestamp((x.body #>> '{wait,until}')::float8 / 1000) at time zone 'Asia/Dubai')::date > today, false) as hold
      from public.buyers x),
    s as (select agency, count(*) filter (where deal) as deals, count(*) filter (where not deal and not lost) as open,
        count(*) filter (where not deal and not lost and not hold and days >= case when spoke then 7 else 2 end) as quiet from b group by agency)
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'type', a.type, 'plan', a.plan, 'state', a.state, 'agents', (select count(*) from public.members m where m.agency = a.id and m.state <> 'paused'),
      'open', coalesce(s.open, 0), 'deals', coalesce(s.deals, 0), 'touch', case when s.open > 0 then floor((s.open - s.quiet) * 100.0 / s.open) end) order by a.created_at), '[]')
    from public.agencies a left join s on s.agency = a.id);
end $$;
create function public.platform_set(target uuid, new_state text, new_plan text) returns void language plpgsql security definer set search_path = '' as $$ begin
  if not app.staff() then raise exception 'Only the platform team can do this.'; end if;
  update public.agencies set state = new_state, plan = new_plan where id = target;
  if not found then raise exception 'That company isn''t there any more.'; end if;
end $$;

-- Start from nothing, then allow only what the website needs. Visitors who aren't signed in get nothing at all.
revoke all on public.agencies, public.members, public.staff, public.listings, public.buyers, public.tasks, public.viewings from anon, authenticated;
revoke execute on all functions in schema app from public;
revoke execute on function public.load(), public.save(jsonb), public.start_agency(text, text, text), public.invite(text, text, text), public.join_agency(uuid), public.platform(), public.platform_set(uuid, text, text) from public, anon;
grant usage on schema app to authenticated;
grant execute on function app.me(), app.agency(), app.name(), app.admin(), app.owner(), app.may(text), app.person(), app.deals(jsonb), app.seats(text), app.room(uuid), app.who() to authenticated;
grant execute on function public.load(), public.save(jsonb), public.start_agency(text, text, text), public.invite(text, text, text), public.join_agency(uuid), public.platform(), public.platform_set(uuid, text, text) to authenticated;
grant select on public.agencies to authenticated;
grant update (name, plan, fee, targets, features) on public.agencies to authenticated;
grant select (id, agency, name, role, owner, state, can, created_at) on public.members to authenticated; -- emails stay out of reach
grant update (role, state, can) on public.members to authenticated;
grant select, delete, insert (agency, id, body), update (body) on public.listings, public.buyers, public.tasks, public.viewings to authenticated;

commit;
