-- Reken je Rot! — kinderen en accounts verwijderen, en het seintje om wakker te blijven (stap 2e)
--
-- Uitvoeren: Supabase → SQL Editor → alles plakken → Run. Eén keer per project, na 01-basis.sql.
-- Gaat er iets mis, dan verandert er niets. Daarna 02-controle.sql draaien.
--
-- - Een ouder of verzorger mag een kind al verwijderen (01-basis.sql). Nieuw: van een verwijderd kind
--   onthouden we alleen de code (geen naam of voortgang), zodat andere apparaten het kind ook weghalen.
-- - verwijder_account(pin): verwijdert het account met alles erbij, alleen met de goede pincode.
-- - wakker(): doet niets behalve "ja" zeggen. tools/wakker.mjs roept dit een paar keer per dag aan,
--   omdat Supabase een gratis project in slaap zet dat een week bijna niet gebruikt wordt.

begin;

create table public.verwijderd (
  kind_id        uuid primary key,
  ouder_id       uuid not null references public.ouders (id) on delete cascade,
  verwijderd_op  timestamptz not null default now()
);
create index verwijderd_ouder on public.verwijderd (ouder_id);

create function prive.onthoud_verwijderd() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- wordt het hele account verwijderd, dan bestaat de ouder al niet meer en onthouden we niets
  insert into public.verwijderd (kind_id, ouder_id)
    select old.id, o.id from public.ouders o where o.id = old.ouder_id
    on conflict (kind_id) do update set ouder_id = excluded.ouder_id, verwijderd_op = now();
  return null;
end $$;
create trigger onthoud_verwijderd after delete on public.kinderen
  for each row execute function prive.onthoud_verwijderd();

-- Komt een kind terug in een account, dan is het niet meer verwijderd
create function prive.vergeet_verwijderd() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.verwijderd v where v.kind_id = new.id;
  return null;
end $$;
create trigger vergeet_verwijderd after insert on public.kinderen
  for each row execute function prive.vergeet_verwijderd();

-- Antwoord: 'goed', of het antwoord van controleer_pin ('fout', 'geblokkeerd' of 'geen')
create function public.verwijder_account(pin text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ik uuid := prive.ouder_zelf();
  uitslag text;
begin
  if ik is null then return 'geen'; end if;
  uitslag := public.controleer_pin(verwijder_account.pin);
  if uitslag <> 'goed' then return uitslag; end if;
  -- de inlog van gekoppelde apparaten, daarna het account zelf; al het andere verdwijnt vanzelf mee
  delete from auth.users u using public.apparaten a where a.ouder_id = ik and u.id = a.user_id and u.is_anonymous;
  delete from auth.users u where u.id = ik;
  return 'goed';
end $$;

create function public.wakker() returns boolean
language sql volatile set search_path = '' as $$ select true $$;

alter table public.verwijderd enable row level security;
create policy "verwijderde kinderen van het gezin zien" on public.verwijderd for select to authenticated
  using (ouder_id = (select prive.mijn_gezin()));

revoke all on public.verwijderd from public, anon, authenticated;
grant select on public.verwijderd to authenticated;
revoke all on function prive.onthoud_verwijderd(), prive.vergeet_verwijderd() from public, anon, authenticated;
revoke all on function public.verwijder_account(text), public.wakker() from public, anon, authenticated;
grant execute on function public.verwijder_account(text) to authenticated;
grant execute on function public.wakker() to anon, authenticated;

commit;

notify pgrst, 'reload schema';
