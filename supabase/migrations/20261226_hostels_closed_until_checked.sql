-- Every hostel group opens only after a person has checked the ID. Until now men's groups opened as soon as any photo was sent.
update public.spaces set gate = true where kind = 'hostel' and not gate;
-- Whoever is inside with an ID that nobody has checked goes back to waiting.
with o as (delete from public.space_members m using public.spaces s, public.student_ids i where s.id = m.space and s.kind = 'hostel' and i.person = m.person and i.space = m.space and i.state = 'waiting' returning m.space, m.person)
insert into public.space_asks (space, person) select space, person from o on conflict do nothing;
