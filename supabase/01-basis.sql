-- Reken je Rot! — database voor accounts (fase 2b)
--
-- Uitvoeren: Supabase → SQL Editor → alles hieronder plakken → Run.
-- Eerst in het testproject (rekenjerot-test), daarna in productie (rekenjerot).
-- Gaat er iets mis, dan wordt er niets veranderd (alles staat tussen begin en commit).
-- Controleren of de beveiliging werkt: 02-controle.sql
--
-- WIE MAG WAT?
-- - Ouder of verzorger (ingelogd met e-mail): alles van zijn eigen kinderen, en niets van anderen.
-- - Gekoppeld apparaat (met een koppelcode, zonder e-mail): de kinderen van dat ene gezin zien en
--   hun voortgang en profiel bijwerken. Geen kinderen toevoegen of verwijderen, geen pincode.
-- - Niet ingelogd: niets.
--
-- WAT STAAT ER?
-- - ouders       naam (voor "Oefeningen van ...") en de versleutelde pincode
-- - kinderen     voornaam/bijnaam, avatar, groep, methode en voortgang. Verder niets over een kind.
-- - apparaten    welke apparaten met een koppelcode gekoppeld zijn
-- - koppelcodes  tijdelijke codes (10 minuten geldig, één keer te gebruiken), versleuteld bewaard
-- Wordt een account verwijderd, dan verdwijnt alles wat erbij hoort vanzelf mee (on delete cascade).

begin;

create extension if not exists pgcrypto with schema extensions;

-- Hulpfuncties staan in een apart, niet van buiten bereikbaar deel
create schema if not exists prive;
revoke all on schema prive from public;
grant usage on schema prive to authenticated;

-- ---------- tabellen ----------
create table public.ouders (
  id             uuid primary key references auth.users (id) on delete cascade,
  naam           text not null default '' check (char_length(naam) <= 40),
  pin_hash       text,
  pin_fouten     int not null default 0,
  pin_dicht_tot  timestamptz,
  aangemaakt_op  timestamptz not null default now()
);

create table public.kinderen (
  id             uuid primary key,          -- dezelfde code als op het apparaat (js/kind.js)
  ouder_id       uuid not null references public.ouders (id) on delete cascade,
  naam           text not null check (char_length(naam) between 1 and 20),
  avatar         text not null check (char_length(avatar) <= 16),
  groep          smallint not null check (groep between 1 and 8),
  methode        text not null default '' check (char_length(methode) <= 30),
  profiel_tijd   bigint not null default 0, -- wanneer naam/avatar/groep/methode veranderd is
  voortgang      jsonb not null default '{}'::jsonb
                 check (jsonb_typeof(voortgang) = 'object' and octet_length(voortgang::text) <= 300000),
  versie         bigint not null default 1, -- telt op bij elke wijziging, zodat twee apparaten elkaar niet overschrijven
  aangemaakt_op  timestamptz not null default now(),
  bijgewerkt_op  timestamptz not null default now()
);
create index kinderen_ouder on public.kinderen (ouder_id);

create table public.apparaten (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  ouder_id       uuid not null references public.ouders (id) on delete cascade,
  gekoppeld_op   timestamptz not null default now()
);
create index apparaten_ouder on public.apparaten (ouder_id);

create table public.koppelcodes (
  ouder_id       uuid primary key references public.ouders (id) on delete cascade,  -- één code tegelijk
  code_hash      text not null unique,
  verloopt_op    timestamptz not null
);

-- ---------- wie is er ingelogd? ----------
-- De ouder of verzorger zelf (leeg bij een gekoppeld apparaat: dat is een account zonder e-mail)
create function prive.ouder_zelf() returns uuid
language sql stable set search_path = '' as $$
  select case when coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then null else auth.uid() end
$$;

-- Bij welk gezin hoort deze gebruiker? (ouder of verzorger zelf, of een gekoppeld apparaat)
create function prive.mijn_gezin() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(prive.ouder_zelf(), (select a.ouder_id from public.apparaten a where a.user_id = auth.uid()))
$$;

-- ---------- vaste controles bij opslaan ----------
create function prive.kind_bijwerken() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.versie := old.versie + 1;
  new.bijgewerkt_op := now();
  return new;
end $$;
create trigger kind_bijwerken before update on public.kinderen
  for each row execute function prive.kind_bijwerken();

create function prive.max_kinderen() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- de rij van de ouder even vasthouden, zodat twee apparaten niet tegelijk over de grens gaan
  perform 1 from public.ouders o where o.id = new.ouder_id for update;
  if (select count(*) from public.kinderen k where k.ouder_id = new.ouder_id) >= 10 then
    raise exception 'Maximaal 10 kinderen per account';
  end if;
  return new;
end $$;
create trigger max_kinderen before insert on public.kinderen
  for each row execute function prive.max_kinderen();

-- ---------- pincode ----------
-- De pincode houdt kinderen uit de ouderomgeving. De versleutelde code verlaat de database nooit.

-- Antwoord: 'goed', 'fout', 'geblokkeerd' (5 keer fout: 15 minuten wachten) of 'geen'
create function public.controleer_pin(pin text) returns text
language plpgsql security definer set search_path = '' as $$
declare o public.ouders;
begin
  select * into o from public.ouders where id = prive.ouder_zelf() for update;
  if not found or o.pin_hash is null then return 'geen'; end if;
  if o.pin_dicht_tot > now() then return 'geblokkeerd'; end if;
  if o.pin_hash = extensions.crypt(coalesce(pin, ''), o.pin_hash) then
    update public.ouders set pin_fouten = 0, pin_dicht_tot = null where id = o.id;
    return 'goed';
  end if;
  if o.pin_fouten >= 4 then
    update public.ouders set pin_fouten = 0, pin_dicht_tot = now() + interval '15 minutes' where id = o.id;
    return 'geblokkeerd';
  end if;
  update public.ouders set pin_fouten = o.pin_fouten + 1 where id = o.id;
  return 'fout';
end $$;

-- Pincode instellen of wijzigen. Heeft het account al een pincode, dan is de oude nodig, óf een
-- inlog met de mailcode van minder dan 15 minuten geleden (zo werkt "pincode vergeten").
-- Antwoord: 'goed', 'ongeldig' (geen 4 cijfers), 'fout', 'geblokkeerd' of 'geen' (geen account)
create function public.zet_pin(nieuw text, oud text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  o public.ouders;
  ingelogd_op double precision;
  uitslag text;
begin
  if nieuw is null or nieuw !~ '^[0-9]{4}$' then return 'ongeldig'; end if;
  select * into o from public.ouders where id = prive.ouder_zelf() for update;
  if not found then return 'geen'; end if;
  if o.pin_hash is not null then
    select max((x ->> 'timestamp')::double precision) into ingelogd_op
      from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) x;
    if ingelogd_op is null or ingelogd_op < extract(epoch from now()) - 900 then
      uitslag := public.controleer_pin(oud);
      if uitslag <> 'goed' then return uitslag; end if;
    end if;
  end if;
  update public.ouders
    set pin_hash = extensions.crypt(nieuw, extensions.gen_salt('bf', 8)), pin_fouten = 0, pin_dicht_tot = null
    where id = o.id;
  return 'goed';
end $$;

-- Is er al een pincode?
create function public.heeft_pin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ouders where id = prive.ouder_zelf() and pin_hash is not null)
$$;

-- ---------- apparaat koppelen ----------
create function prive.code_hash(code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex')
$$;

-- Nieuwe code maken, bv. 'K7WD-3MPX' (zonder I, O, 0 en 1, die lijken te veel op elkaar)
create function public.maak_koppelcode() returns text
language plpgsql security definer set search_path = '' as $$
declare
  tekens constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  toeval bytea := extensions.gen_random_bytes(8);
  code text := '';
begin
  if not exists (select 1 from public.ouders where id = prive.ouder_zelf()) then
    raise exception 'Alleen een ouder of verzorger kan een koppelcode maken';
  end if;
  for i in 0..7 loop
    code := code || substr(tekens, get_byte(toeval, i) % 32 + 1, 1);
  end loop;
  insert into public.koppelcodes (ouder_id, code_hash, verloopt_op)
    values (prive.ouder_zelf(), prive.code_hash(code), now() + interval '10 minutes')
    on conflict (ouder_id) do update set code_hash = excluded.code_hash, verloopt_op = excluded.verloopt_op;
  return substr(code, 1, 4) || '-' || substr(code, 5, 4);
end $$;

-- Op het andere apparaat: code invullen. Geeft true als het gelukt is. Daarna is de code op.
create function public.gebruik_koppelcode(code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare gezin uuid;
begin
  if auth.uid() is null or prive.ouder_zelf() is not null then return false; end if;
  delete from public.koppelcodes k
    where k.code_hash = prive.code_hash(gebruik_koppelcode.code) and k.verloopt_op > now()
    returning k.ouder_id into gezin;
  if gezin is null then return false; end if;
  insert into public.apparaten (user_id, ouder_id) values (auth.uid(), gezin)
    on conflict (user_id) do update set ouder_id = excluded.ouder_id, gekoppeld_op = now();
  return true;
end $$;

-- ---------- beveiliging per rij (Row Level Security) ----------
alter table public.ouders      enable row level security;
alter table public.kinderen    enable row level security;
alter table public.apparaten   enable row level security;
alter table public.koppelcodes enable row level security;   -- geen regels: alleen via de functies hierboven

create policy "eigen account zien" on public.ouders for select to authenticated
  using (id = (select prive.mijn_gezin()));
create policy "eigen account maken" on public.ouders for insert to authenticated
  with check (id = (select prive.ouder_zelf()));
create policy "eigen account wijzigen" on public.ouders for update to authenticated
  using (id = (select prive.ouder_zelf())) with check (id = (select prive.ouder_zelf()));

create policy "kinderen van het gezin zien" on public.kinderen for select to authenticated
  using (ouder_id = (select prive.mijn_gezin()));
create policy "kinderen van het gezin bijwerken" on public.kinderen for update to authenticated
  using (ouder_id = (select prive.mijn_gezin())) with check (ouder_id = (select prive.mijn_gezin()));
create policy "kind toevoegen" on public.kinderen for insert to authenticated
  with check (ouder_id = (select prive.ouder_zelf()));
create policy "kind verwijderen" on public.kinderen for delete to authenticated
  using (ouder_id = (select prive.ouder_zelf()));

create policy "gekoppelde apparaten zien" on public.apparaten for select to authenticated
  using (ouder_id = (select prive.ouder_zelf()) or user_id = (select auth.uid()));
create policy "apparaat ontkoppelen" on public.apparaten for delete to authenticated
  using (ouder_id = (select prive.ouder_zelf()) or user_id = (select auth.uid()));

-- ---------- rechten: eerst alles dicht, dan alleen open wat nodig is ----------
revoke all on public.ouders, public.kinderen, public.apparaten, public.koppelcodes from public, anon, authenticated;
grant select (id, naam, aangemaakt_op), insert (id, naam), update (naam) on public.ouders to authenticated;
grant select, delete on public.kinderen to authenticated;
grant insert (id, ouder_id, naam, avatar, groep, methode, profiel_tijd, voortgang) on public.kinderen to authenticated;
grant update (naam, avatar, groep, methode, profiel_tijd, voortgang) on public.kinderen to authenticated;
grant select, delete on public.apparaten to authenticated;

revoke all on all functions in schema prive from public, anon, authenticated;
grant execute on function prive.ouder_zelf(), prive.mijn_gezin() to authenticated;
revoke all on function public.controleer_pin(text), public.zet_pin(text, text), public.heeft_pin(),
  public.maak_koppelcode(), public.gebruik_koppelcode(text) from public, anon, authenticated;
grant execute on function public.controleer_pin(text), public.zet_pin(text, text), public.heeft_pin(),
  public.maak_koppelcode(), public.gebruik_koppelcode(text) to authenticated;

commit;

-- Vertel de API dat er nieuwe tabellen zijn
notify pgrst, 'reload schema';
