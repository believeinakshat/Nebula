-- AI scores. Run this once, after setup.sql. Nebula works without it, just without scores.
-- Only the scoring service can write scores, so nobody can give themselves a better one.
begin;

create table public.buyer_scores (
  agency uuid not null, buyer text not null, n int check (n between 0 and 100), why text[] not null, next text not null, mark text not null, at timestamptz not null default now(),
  primary key (agency, buyer), foreign key (agency, buyer) references public.buyers on delete cascade
);
create table public.agent_scores (
  member uuid primary key references public.members on delete cascade, agency uuid not null references public.agencies on delete cascade,
  n int check (n between 0 and 100), why text[] not null, next text not null, mark text not null, at timestamptz not null default now()
);
create index on public.agent_scores (agency);
-- One row for each time Claude is asked. It keeps the daily limit, and shows what was used.
create table public.score_runs (
  id uuid primary key default gen_random_uuid(), agency uuid not null references public.agencies on delete cascade, by_member uuid references public.members on delete set null,
  what text not null check (what in ('buyers', 'agents')), at timestamptz not null default now(), model text, input int, output int
);
create index on public.score_runs (agency, at);
-- What was known about a buyer when they were scored: numbers and fixed words, no names and no notes. Our own model can learn from it. It goes when the buyer is removed.
create table public.score_facts (
  agency uuid not null, buyer text not null, at timestamptz not null default now(), facts jsonb not null, n int, model text,
  primary key (agency, buyer, at), foreign key (agency, buyer) references public.buyers on delete cascade
);
alter table public.buyer_scores enable row level security;
alter table public.agent_scores enable row level security;
alter table public.score_runs enable row level security;
alter table public.score_facts enable row level security;
create policy "scores follow the buyer" on public.buyer_scores for select to authenticated using (agency = (select app.agency()) and exists (select from public.buyers b where b.agency = buyer_scores.agency and b.id = buyer_scores.buyer));
create policy "your own score, or all for admins" on public.agent_scores for select to authenticated using (agency = (select app.agency()) and ((select app.admin()) or member = (select (app.me()).id)));

/* Each row, and what happened to that buyer afterwards. Run `select * from app.training` in the SQL editor to train a model, or to see how often Claude was right. */
create view app.training with (security_invoker = true) as
  select f.facts, f.n as claude, f.model, f.at, e.kind as outcome, case when e.at is not null then round((e.at - extract(epoch from f.at) * 1000) / 864e5) end as days_later
  from public.score_facts f join public.buyers b on b.agency = f.agency and b.id = f.buyer
  left join lateral (select x ->> 'kind' as kind, (x ->> 'at')::numeric as at from jsonb_array_elements(b.body -> 'log') x where x ->> 'kind' in ('deal', 'lost') order by 2 limit 1) e on true;

create function app.score_limit() returns int language sql immutable set search_path = '' as $$ select 30 $$; -- times a day for each agency
create function public.scores() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'buyers', (select coalesce(jsonb_agg(jsonb_build_object('id', buyer, 'n', n, 'why', why, 'next', next, 'mark', mark, 'at', floor(extract(epoch from at) * 1000))), '[]') from public.buyer_scores),
    'agents', (select coalesce(jsonb_agg(jsonb_build_object('id', member, 'n', n, 'why', why, 'next', next, 'mark', mark, 'at', floor(extract(epoch from at) * 1000))), '[]') from public.agent_scores)) $$;
/* Checked as the person who asked. The agency is locked first, so many requests at once can't slip past the limit. */
create function public.score_open(what text) returns uuid language plpgsql security definer set search_path = '' as $$
declare a uuid := app.agency(); r uuid; begin
  if a is null then raise exception 'You can''t do that right now.'; end if;
  if what = 'agents' and not app.admin() then raise exception 'Only an admin can score the team.'; end if;
  perform from public.agencies where id = a for update;
  if (select count(*) from public.score_runs s where s.agency = a and s.at > now() - interval '1 day') >= app.score_limit() then raise exception 'Your agency has used today''s AI scoring. Try again tomorrow.'; end if;
  insert into public.score_runs (agency, by_member, what) values (a, (app.me()).id, what) returning id into r;
  return r;
end $$;
/* Only the scoring service may call this. */
create function public.score_save(run uuid, what text, results jsonb, spent jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare a uuid; begin
  update public.score_runs s set model = spent ->> 'model', input = (spent ->> 'input')::int, output = (spent ->> 'output')::int where s.id = run and s.what = score_save.what and s.model is null returning agency into a;
  if a is null then raise exception 'Unknown run.'; end if;
  if what = 'buyers' then
    insert into public.buyer_scores (agency, buyer, n, why, next, mark)
      select a, b.id, (x ->> 'n')::int, array(select jsonb_array_elements_text(x -> 'why')), x ->> 'next', x ->> 'mark' from jsonb_array_elements(results) x join public.buyers b on b.agency = a and b.id = x ->> 'id'
      on conflict (agency, buyer) do update set n = excluded.n, why = excluded.why, next = excluded.next, mark = excluded.mark, at = now();
    insert into public.score_facts (agency, buyer, facts, n, model)
      select a, b.id, x -> 'facts', (x ->> 'n')::int, spent ->> 'model' from jsonb_array_elements(results) x join public.buyers b on b.agency = a and b.id = x ->> 'id';
  else
    insert into public.agent_scores (agency, member, n, why, next, mark)
      select a, m.id, (x ->> 'n')::int, array(select jsonb_array_elements_text(x -> 'why')), x ->> 'next', x ->> 'mark' from jsonb_array_elements(results) x join public.members m on m.agency = a and m.id = (x ->> 'id')::uuid
      on conflict (member) do update set n = excluded.n, why = excluded.why, next = excluded.next, mark = excluded.mark, at = now();
  end if;
end $$;

revoke all on public.buyer_scores, public.agent_scores, public.score_runs, public.score_facts from anon, authenticated;
revoke all on app.training from public, anon, authenticated;
revoke execute on function app.score_limit(), public.scores(), public.score_open(text), public.score_save(uuid, text, jsonb, jsonb) from public, anon, authenticated;
grant select on public.buyer_scores, public.agent_scores to authenticated;
grant execute on function public.scores(), public.score_open(text) to authenticated;
grant execute on function public.score_save(uuid, text, jsonb, jsonb) to service_role;

commit;
