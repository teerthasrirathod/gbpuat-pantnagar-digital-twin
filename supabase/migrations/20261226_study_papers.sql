-- Course outlines and old question papers that students give. The files are private: only people who are logged in and ready can open them.
create table public.study_papers (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z0-9/&-]{4,24}$'),
  kind text not null check (kind in ('outline', 'paper')),
  exam text not null default '' check (exam in ('', 'end', 'mid', 'prefinal', 'quiz')),
  year integer check (year between 2000 and 2100),          -- the year the academic year began: 2025 means 2025-26
  body text not null default '' check (char_length(body) <= 20000),
  files text[] not null default '{}' check (cardinality(files) <= 6),
  person uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  by_name text not null default '',
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check (cardinality(files) > 0 or char_length(body) >= 20),
  check ((kind = 'outline' and exam = '') or (kind = 'paper' and exam <> '' and year is not null))
);
create index study_papers_code on public.study_papers (code, created_at desc);
create index study_papers_person on public.study_papers (person);
create table public.study_reports (
  paper uuid not null references public.study_papers (id) on delete cascade,
  person uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (paper, person)
);
create index study_reports_person on public.study_reports (person);
alter table public.study_papers enable row level security;
alter table public.study_reports enable row level security;
revoke all on public.study_papers, public.study_reports from anon, authenticated;
grant select, delete on public.study_papers to authenticated;
grant insert (code, kind, exam, year, body, files) on public.study_papers to authenticated;
grant insert (paper) on public.study_reports to authenticated;
create policy "read study papers" on public.study_papers for select to authenticated using ((select private.may_post()) and (not hidden or person = (select auth.uid()) or (select private.is_admin())));
create policy "give study papers" on public.study_papers for insert to authenticated with check (person = (select auth.uid()) and (select private.may_post()));
create policy "take back study papers" on public.study_papers for delete to authenticated using (person = (select auth.uid()) or (select private.is_admin()));
create policy "report study papers" on public.study_reports for insert to authenticated with check (person = (select auth.uid()) and (select private.may_post()));

create function private.check_study() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select name into new.by_name from public.profiles where id = new.person;
  if exists (select 1 from unnest(new.files) f where f !~ ('^' || new.person::text || '/[0-9a-z]{8,40}\.(jpg|png|pdf)$')) then raise exception 'not your file' using errcode = 'P0001'; end if;
  if new.body ~ '(^|[^0-9])[6-9]([ -]?[0-9]){9}([^0-9]|$)' then raise exception 'phone number in paper' using errcode = 'P0001'; end if;
  if private.unfit(new.body) then raise exception 'unfit words' using errcode = 'P0001'; end if;
  -- An end-term paper of the running year is not a previous paper until those exams are over (the last one is on 13 January 2027).
  if new.kind = 'paper' and (new.year > 2026 or (new.exam = 'end' and new.year = 2026 and now() < '2027-01-20')) then raise exception 'exam not over' using errcode = 'P0001'; end if;
  if (select count(*) from public.study_papers where person = new.person and created_at > now() - interval '1 day') >= 20 then raise exception 'too many study papers' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger check_study before insert on public.study_papers for each row execute function private.check_study();
create function private.after_study_report() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.study_reports where paper = new.paper) >= 3 then update public.study_papers set hidden = true where id = new.paper; end if;
  return null;
end $$;
create trigger after_study_report after insert on public.study_reports for each row execute function private.after_study_report();
revoke all on function private.check_study(), private.after_study_report() from public, anon, authenticated;

-- How many outlines and old papers there are for each course.
create function public.study_have() returns table (code text, outlines bigint, papers bigint) language sql stable security invoker set search_path = '' as $$
  select s.code, count(*) filter (where s.kind = 'outline'), count(*) filter (where s.kind = 'paper') from public.study_papers s where not s.hidden group by s.code
$$;
revoke all on function public.study_have() from public, anon;
grant execute on function public.study_have() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('study', 'study', false, 8000000, array['image/jpeg', 'image/png', 'application/pdf']);
create policy "give own study files" on storage.objects for insert to authenticated with check (bucket_id = 'study' and (storage.foldername(name))[1] = (select auth.uid())::text and private.may_post());
create policy "open study files" on storage.objects for select to authenticated using (bucket_id = 'study' and ((storage.foldername(name))[1] = (select auth.uid())::text or exists (select 1 from public.study_papers p where name = any (p.files))));
create policy "delete own study files" on storage.objects for delete to authenticated using (bucket_id = 'study' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin()));
