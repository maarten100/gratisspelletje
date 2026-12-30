-- Reken je Rot! — controle van de beveiliging
--
-- Uitvoeren: Supabase → SQL Editor → alles plakken → Run. Kan altijd opnieuw.
-- Eerst moeten 01-basis.sql en 03-verwijderen.sql uitgevoerd zijn.
-- Maakt drie nepaccounts (Anna, Bram en een tablet), probeert wat wel en niet mag, en draait
-- daarna alles terug. Er blijft niets achter.
--
-- Goed:  onderaan staat een tabel met "ALLES IN ORDE".
-- Fout:  een rode melding die begint met "CONTROLE MISLUKT" en vertelt wat er niet klopt.

begin;

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('00000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'anna@controle.invalid', false),
  ('00000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'bram@controle.invalid', false),
  ('00000000-0000-4000-8000-00000000000c', 'authenticated', 'authenticated', null, true);

do $controle$
declare
  anna   constant uuid := '00000000-0000-4000-8000-00000000000a';
  bram   constant uuid := '00000000-0000-4000-8000-00000000000b';
  tablet constant uuid := '00000000-0000-4000-8000-00000000000c';
  kind_a constant uuid := '00000000-0000-4000-8000-0000000000a1';
  kind_b constant uuid := '00000000-0000-4000-8000-0000000000b1';
  als_anna   text := json_build_object('sub', anna,   'role', 'authenticated', 'is_anonymous', false)::text;
  als_bram   text := json_build_object('sub', bram,   'role', 'authenticated', 'is_anonymous', false)::text;
  als_tablet text := json_build_object('sub', tablet, 'role', 'authenticated', 'is_anonymous', true)::text;
  net_ingelogd text := json_build_object('sub', anna, 'role', 'authenticated', 'is_anonymous', false,
    'amr', json_build_array(json_build_object('method', 'otp', 'timestamp', extract(epoch from now())::bigint)))::text;
  n int;
  t text;
  code text;
  mislukt boolean;
begin
  -- Anna en Bram maken elk een account met één kind
  perform set_config('request.jwt.claims', als_anna, true);
  set local role authenticated;
  insert into public.ouders (id, naam) values (anna, 'Anna');
  insert into public.kinderen (id, ouder_id, naam, avatar, groep) values (kind_a, anna, 'Noor', '🐼', 4);
  perform set_config('request.jwt.claims', als_bram, true);
  insert into public.ouders (id, naam) values (bram, 'Bram');
  insert into public.kinderen (id, ouder_id, naam, avatar, groep) values (kind_b, bram, 'Sem', '🦊', 5);

  -- 1. Bram ziet alleen zijn eigen kind en account
  select count(*) into n from public.kinderen;
  if n <> 1 then raise exception 'CONTROLE MISLUKT: Bram ziet % kinderen in plaats van 1', n; end if;
  select count(*) into n from public.ouders;
  if n <> 1 then raise exception 'CONTROLE MISLUKT: Bram ziet % accounts in plaats van 1', n; end if;

  -- 2. Bram kan het kind van Anna niet wijzigen of verwijderen
  update public.kinderen set naam = 'Gehackt' where id = kind_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: Bram kan het kind van Anna wijzigen'; end if;
  delete from public.kinderen where id = kind_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: Bram kan het kind van Anna verwijderen'; end if;

  -- 3. Bram kan geen kind bij Anna zetten, en zijn kind niet aan Anna geven
  mislukt := false;
  begin
    insert into public.kinderen (id, ouder_id, naam, avatar, groep) values (gen_random_uuid(), anna, 'Nep', '🐸', 3);
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: Bram kan een kind bij Anna zetten'; end if;
  mislukt := false;
  begin
    update public.kinderen set ouder_id = anna where id = kind_b;
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: een kind kan van account wisselen'; end if;

  -- 4. Niemand kan de versleutelde pincode of de koppelcodes lezen
  mislukt := false;
  begin
    execute 'select pin_hash from public.ouders' into t;
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: de versleutelde pincode is leesbaar'; end if;
  mislukt := false;
  begin
    execute 'select code_hash from public.koppelcodes' into t;
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: koppelcodes zijn leesbaar'; end if;

  -- 5. Pincode: instellen, goed, wijzigen, vergeten, en dicht na 5 keer fout
  perform set_config('request.jwt.claims', als_anna, true);
  if public.zet_pin('12a4') <> 'ongeldig' then raise exception 'CONTROLE MISLUKT: een pincode met een letter wordt aangenomen'; end if;
  if public.heeft_pin() then raise exception 'CONTROLE MISLUKT: er is al een pincode'; end if;
  t := public.zet_pin('1234');
  if t <> 'goed' then raise exception 'CONTROLE MISLUKT: pincode instellen lukt niet (%)', t; end if;
  -- apart, want binnen één opdracht ziet heeft_pin() de wijziging van zet_pin() nog niet
  if not public.heeft_pin() then raise exception 'CONTROLE MISLUKT: de ingestelde pincode wordt niet gevonden'; end if;
  if public.controleer_pin('1234') <> 'goed' then raise exception 'CONTROLE MISLUKT: de goede pincode wordt geweigerd'; end if;
  if public.zet_pin('5678') = 'goed' then raise exception 'CONTROLE MISLUKT: pincode wijzigen kan zonder de oude'; end if;
  if public.zet_pin('5678', '1234') <> 'goed' then raise exception 'CONTROLE MISLUKT: pincode wijzigen met de oude lukt niet'; end if;
  for i in 1..4 loop
    if public.controleer_pin('0000') <> 'fout' then raise exception 'CONTROLE MISLUKT: foute pincode nummer % geeft geen "fout"', i; end if;
  end loop;
  if public.controleer_pin('0000') <> 'geblokkeerd' or public.controleer_pin('5678') <> 'geblokkeerd' then
    raise exception 'CONTROLE MISLUKT: na 5 keer fout gaat de pincode niet dicht'; end if;
  perform set_config('request.jwt.claims', net_ingelogd, true);
  if public.zet_pin('4321') <> 'goed' or public.controleer_pin('4321') <> 'goed' then
    raise exception 'CONTROLE MISLUKT: "pincode vergeten" werkt niet na opnieuw inloggen'; end if;

  -- 6. Tablet: vóór het koppelen niets, met een foute code niets
  perform set_config('request.jwt.claims', als_anna, true);
  code := public.maak_koppelcode();
  if code !~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$' then raise exception 'CONTROLE MISLUKT: vreemde koppelcode %', code; end if;
  perform set_config('request.jwt.claims', als_tablet, true);
  select count(*) into n from public.kinderen;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: een niet-gekoppeld apparaat ziet kinderen'; end if;
  if public.gebruik_koppelcode('AAAA-AAAA') then raise exception 'CONTROLE MISLUKT: een foute koppelcode werkt'; end if;
  mislukt := false;
  begin
    insert into public.ouders (id, naam) values (tablet, 'Tablet');
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: een apparaat zonder e-mail kan een account maken'; end if;

  -- 7. Tablet: met de goede code (ook in kleine letters) alleen het gezin van Anna, en één keer te gebruiken
  if not public.gebruik_koppelcode(lower(code)) then raise exception 'CONTROLE MISLUKT: de goede koppelcode werkt niet'; end if;
  if public.gebruik_koppelcode(code) then raise exception 'CONTROLE MISLUKT: een koppelcode werkt twee keer'; end if;
  select string_agg(naam, ',') into t from public.kinderen;
  if t is distinct from 'Noor' then raise exception 'CONTROLE MISLUKT: de tablet ziet "%" in plaats van alleen Noor', t; end if;
  update public.kinderen set voortgang = '{"dagen":["2026-12-22"]}'::jsonb where id = kind_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CONTROLE MISLUKT: de tablet kan de voortgang niet bijwerken'; end if;
  select versie into n from public.kinderen where id = kind_a;
  if n <> 2 then raise exception 'CONTROLE MISLUKT: het versienummer telt niet op (%)', n; end if;
  delete from public.kinderen where id = kind_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: de tablet kan een kind verwijderen'; end if;
  if public.controleer_pin('4321') <> 'geen' then raise exception 'CONTROLE MISLUKT: de tablet kan de pincode proberen'; end if;
  mislukt := false;
  begin
    perform public.maak_koppelcode();
  exception when raise_exception then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: de tablet kan zelf koppelcodes maken'; end if;

  -- 8. Verlopen koppelcode
  perform set_config('request.jwt.claims', als_bram, true);
  code := public.maak_koppelcode();
  reset role;
  update public.koppelcodes set verloopt_op = now() - interval '1 second' where ouder_id = bram;
  set local role authenticated;
  perform set_config('request.jwt.claims', als_tablet, true);
  if public.gebruik_koppelcode(code) then raise exception 'CONTROLE MISLUKT: een verlopen koppelcode werkt nog'; end if;

  -- 9. Anna ontkoppelt de tablet: die ziet daarna niets meer
  perform set_config('request.jwt.claims', als_anna, true);
  delete from public.apparaten where user_id = tablet;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CONTROLE MISLUKT: Anna kan de tablet niet ontkoppelen'; end if;
  perform set_config('request.jwt.claims', als_tablet, true);
  select count(*) into n from public.kinderen;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: een ontkoppelde tablet ziet nog kinderen'; end if;

  -- 10. Maximaal 10 kinderen
  perform set_config('request.jwt.claims', als_anna, true);
  for i in 2..10 loop
    insert into public.kinderen (id, ouder_id, naam, avatar, groep) values (gen_random_uuid(), anna, 'Kind ' || i, '🐸', 3);
  end loop;
  mislukt := false;
  begin
    insert into public.kinderen (id, ouder_id, naam, avatar, groep) values (gen_random_uuid(), anna, 'Kind 11', '🐸', 3);
  exception when raise_exception then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: meer dan 10 kinderen kan'; end if;

  -- 11. Wie niet is ingelogd, kan nergens bij
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  mislukt := false;
  begin
    select count(*) into n from public.kinderen;
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: zonder inloggen kun je bij de kinderen'; end if;
  mislukt := false;
  begin
    perform public.controleer_pin('4321');
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: zonder inloggen kun je pincodes proberen'; end if;

  if not public.wakker() then raise exception 'CONTROLE MISLUKT: het seintje om wakker te blijven werkt niet'; end if;
  mislukt := false;
  begin
    perform public.verwijder_account('4321');
  exception when insufficient_privilege then mislukt := true; end;
  if not mislukt then raise exception 'CONTROLE MISLUKT: zonder inloggen kun je accounts verwijderen'; end if;

  -- 12. Kind verwijderen: het gezin ziet alleen de code terug, een ander gezin niets
  set local role authenticated;
  perform set_config('request.jwt.claims', als_anna, true);
  delete from public.kinderen where id = kind_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'CONTROLE MISLUKT: Anna kan haar kind niet verwijderen'; end if;
  select count(*) into n from public.verwijderd where kind_id = kind_a;
  if n <> 1 then raise exception 'CONTROLE MISLUKT: andere apparaten horen niet dat een kind verwijderd is'; end if;
  perform set_config('request.jwt.claims', als_bram, true);
  select count(*) into n from public.verwijderd;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: Bram ziet welke kinderen Anna verwijderd heeft'; end if;
  perform set_config('request.jwt.claims', als_anna, true);
  insert into public.kinderen (id, ouder_id, naam, avatar, groep) values (kind_a, anna, 'Noor', '🐼', 4);
  select count(*) into n from public.verwijderd where kind_id = kind_a;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: een teruggezet kind geldt nog als verwijderd'; end if;

  -- 13. Account verwijderen: alleen met de goede pincode, en alleen het eigen account
  perform set_config('request.jwt.claims', als_bram, true);
  t := public.zet_pin('1111');
  code := public.maak_koppelcode();
  perform set_config('request.jwt.claims', als_tablet, true);
  if not public.gebruik_koppelcode(code) then raise exception 'CONTROLE MISLUKT: tablet koppelen aan Bram lukt niet'; end if;
  if public.verwijder_account('1111') <> 'geen' then raise exception 'CONTROLE MISLUKT: een gekoppelde tablet kan een account verwijderen'; end if;
  perform set_config('request.jwt.claims', als_bram, true);
  if public.verwijder_account('2222') <> 'fout' then raise exception 'CONTROLE MISLUKT: account verwijderen kan met een foute pincode'; end if;
  t := public.verwijder_account('1111');
  if t <> 'goed' then raise exception 'CONTROLE MISLUKT: account verwijderen lukt niet (%)', t; end if;
  reset role;
  select count(*) into n from auth.users where id in (bram, tablet);
  if n <> 0 then raise exception 'CONTROLE MISLUKT: na het verwijderen blijft een inlog staan'; end if;
  select (select count(*) from public.kinderen where ouder_id = bram) + (select count(*) from public.ouders where id = bram)
    + (select count(*) from public.apparaten where ouder_id = bram) + (select count(*) from public.verwijderd where ouder_id = bram) into n;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: na het verwijderen van een account blijven gegevens staan'; end if;
  select count(*) into n from public.kinderen where ouder_id = anna;
  if n <> 10 then raise exception 'CONTROLE MISLUKT: het account van Anna is ook geraakt (% kinderen)', n; end if;

  -- 14. Verwijderen vanuit het dashboard (Authentication → Users) = ook alles weg
  reset role;
  delete from auth.users where id = anna;
  select count(*) + (select count(*) from public.verwijderd where ouder_id = anna) into n from public.kinderen where ouder_id = anna;
  if n <> 0 then raise exception 'CONTROLE MISLUKT: na het verwijderen van een account blijven kinderen staan'; end if;
end
$controle$;

rollback;

select 'ALLES IN ORDE' as uitslag, 'de beveiliging werkt en er is niets achtergebleven' as toelichting;
