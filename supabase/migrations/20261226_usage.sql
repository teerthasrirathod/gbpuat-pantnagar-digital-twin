-- How many people use the app: one row for a person and a day (India time), nothing about what they opened.
-- Written when the app reports that it was opened. Read only as totals, by admins, through usage_numbers().
create table private.active_days (
  person uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  primary key (person, day)
);
create index active_days_day on private.active_days (day);
alter table private.active_days enable row level security;
revoke all on private.active_days from public, anon, authenticated;

create function private.mark_day() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.active_days (person, day) values (new.id, (now() at time zone 'Asia/Kolkata')::date) on conflict do nothing;
  return null;
end $$;
revoke all on function private.mark_day() from public, anon, authenticated;
create trigger mark_day after insert or update of last_seen, here_at on public.profiles for each row execute function private.mark_day();

-- The days before counting began: what other records prove. These days are a least number, not a full one.
insert into private.active_days (person, day)
  select distinct p, (t at time zone 'Asia/Kolkata')::date from (
    select id p, created_at t from public.profiles union all select id, last_seen from public.profiles union all select id, here_at from public.profiles
    union all select sender, created_at from public.direct union all select sender, created_at from public.messages union all select author, created_at from public.posts
    union all select person, created_at from public.talk union all select owner, created_at from public.offers union all select person, created_at from public.study_papers
    union all select person, created_at from public.feedback union all select person, created_at from public.survey_answers union all select person, created_at from public.student_ids
  ) x where t is not null and exists (select 1 from public.profiles q where q.id = p) on conflict do nothing;

create function public.usage_numbers() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t date := (now() at time zone 'Asia/Kolkata')::date; full_from constant date := '2026-12-26'; first date;
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select min(day) into first from private.active_days;
  return (
    with who as (select id, (created_at at time zone 'Asia/Kolkata')::date j, installed, role, year, last_seen from public.profiles where ready and not blocked),
    act as (select a.person, a.day from private.active_days a join who on who.id = a.person),
    d as (select g::date d from generate_series(greatest(first, t - 29), t, interval '1 day') g),
    ret as (select n, t0.done, count(*) filter (where ok) base, count(*) filter (where ok and exists (select 1 from act where act.person = who.id and act.day = who.j + n)) back
      from unnest(array[1, 3, 7, 14, 30]) n
      cross join lateral (select exists (select 1 from who where who.j + n between full_from and t - 1) done) t0
      cross join lateral (select who.*, who.j + n between full_from and case when t0.done then t - 1 else t end ok from who) who group by n, t0.done),
    wk as (select id, date_trunc('week', j)::date w from who),
    coh as (select wk.w, k, count(*) size, count(*) filter (where exists (select 1 from act where act.person = wk.id and act.day between wk.w + 7 * k and wk.w + 7 * k + 6)) here
      from wk cross join generate_series(0, 7) k where wk.w >= date_trunc('week', t)::date - 49 and wk.w + 7 * k <= t group by 1, 2),
    churn as (select n, first <= t - (2 * n - 1) ready, t + (first - (t - (2 * n - 1))) from_day,
      (select count(distinct person) from act where day between t - (2 * n - 1) and t - n) base,
      (select count(distinct a.person) from act a where a.day between t - (2 * n - 1) and t - n and not exists (select 1 from act b where b.person = a.person and b.day > t - n)) gone
      from unnest(array[7, 30]) n),
    did as (select 'Wrote to a person' what, 1 o, sender p from public.direct where created_at > now() - interval '7 days' union all select 'Wrote in a group', 2, author from public.posts where created_at > now() - interval '7 days'
      union all select 'Put up an offer or a wish', 3, owner from public.offers where created_at > now() - interval '7 days' union all select 'Wrote in Discussions', 4, person from public.talk where created_at > now() - interval '7 days'
      union all select 'Gave a paper or outline', 5, person from public.study_papers where created_at > now() - interval '7 days')
    select jsonb_build_object(
      'at', now(), 'first', first, 'full_from', full_from, 'people', (select count(*) from who), 'installed', (select count(*) from who where installed),
      'dau', (select count(*) from act where day = t), 'yesterday', (select count(*) from act where day = t - 1),
      'wau', (select count(distinct person) from act where day > t - 7), 'mau', (select count(distinct person) from act where day > t - 30),
      'before', (select count(*) from who where j < t), 'again', (select count(*) from who where j < t and exists (select 1 from act where act.person = who.id and act.day > who.j)),
      'per', (select round(count(*)::numeric / nullif(count(distinct person), 0), 1) from act where day > t - 7),
      'quiet', (select count(*) from who where last_seen < now() - interval '7 days'),
      'days', (select jsonb_agg(jsonb_build_object('d', d.d, 'n', (select count(*) from act where day = d.d), 'new', (select count(*) from who where j = d.d)) order by d.d) from d),
      'keep', (select jsonb_agg(jsonb_build_object('n', n, 'base', base, 'back', back, 'done', done) order by n) from ret),
      'weeks', (select coalesce(jsonb_agg(jsonb_build_object('w', w, 'size', size, 'here', l) order by w desc), '[]') from (select w, max(size) size, jsonb_agg(here order by k) l from coh group by w) x),
      'churn', (select jsonb_agg(jsonb_build_object('n', n, 'ready', ready, 'from', from_day, 'base', base, 'gone', gone) order by n) from churn),
      'did', (select coalesce(jsonb_agg(jsonb_build_object('what', what, 'n', n) order by o), '[]') from (select what, o, count(distinct p) n from did group by 1, 2) x),
      'who', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'all', a, 'here', h) order by a desc), '[]') from (select case when year = 'Driver' then 'driver' when role = 'student' then coalesce(nullif(year, ''), 'student') when role = '' then 'not said' else role end k, count(*) a, count(*) filter (where exists (select 1 from act where act.person = who.id and act.day > t - 7)) h from who group by 1) x)
    ));
end $$;
revoke all on function public.usage_numbers() from public, anon;
grant execute on function public.usage_numbers() to authenticated;
