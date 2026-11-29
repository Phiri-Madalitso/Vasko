# Supabase (piloten)

Skjema, tilgangsregler (RLS) og tester for pilot-PWA-en. Se ADR 0004.

## Første gangs oppsett
1. **Lag prosjektet i Stockholm (eu-north-1)** (ADR 0004). Regionen kan ikke endres etterpå.
2. **Kjør skjemaet:** åpne SQL Editor, lim inn `migrations/20261129120000_pilot_init.sql` og kjør det.
3. **Slå av selvregistrering:** Authentication → Sign In / Providers → skru av «Allow new users to sign up». Sett minimum passordlengde til 12 tegn samme sted. (Brukere uten profil får ingen tilgang uansett, men det skal ikke kunne lages kontoer utenfra.)
4. **Lag brukerne** under Authentication → Users → Add user (e-post + passord, huk av «Auto Confirm User»):
   - kunde A, kunde B, én sjåfør og én admin.
5. **Gi brukerne rolle og profil.** Hver ny bruker får automatisk en tom kundeprofil (`handle_new_user`). Fyll den ut i SQL Editor. Bytt ut e-postene, og bruk **testadresser** til databehandleravtalen med Supabase er arkivert og pilotkundene har samtykket (ADR 0004):

```sql
update public.profiles p set display_name = 'Kunde A', address_line = 'Testveien 1', postal_code = '4638', phone = '+47 00000000'
from auth.users u where u.id = p.id and u.email = 'kunde-a@eksempel.no';

update public.profiles p set role = 'sjafor', display_name = 'Sjåfør'
from auth.users u where u.id = p.id and u.email = 'sjafor@eksempel.no';

update public.profiles p set role = 'admin', display_name = 'Admin'
from auth.users u where u.id = p.id and u.email = 'admin@eksempel.no';
```

   Postnummeret må ligge i et område (steg 6), ellers kan kunden ikke bestille.

6. **Legg inn området og lukene.** Migreringen lager området «Pilotområde» med postnumrene til kundene som finnes. Nye postnummer legges til slik:

```sql
insert into public.area_postal_codes (postal_code, area_id)
select '4639', id from public.areas where name = 'Pilotområde';
```

   Lag noen tidsluker til adminsiden er ferdig. Hver luke trenger et område, og har 3 plasser hvis ikke annet er satt:

```sql
insert into public.time_slots (kind, starts_at, ends_at, area_id, capacity)
select kind, starts_at::timestamptz, ends_at::timestamptz, a.id, 3
from (values
  ('henting'::public.slot_kind,  '2026-12-01 17:00+01', '2026-12-01 19:00+01'),
  ('levering'::public.slot_kind, '2026-12-03 17:00+01', '2026-12-03 19:00+01')
) v(kind, starts_at, ends_at), public.areas a
where a.name = 'Pilotområde';
```

7. **Nøkler til `web/`:** Project Settings → API. Kopier Project URL og `anon`-nøkkelen inn i `web/.env.local` (se `web/.env.example`). **Aldri** `service_role`-nøkkelen i `web/`.

## Tidsluker, varsler og påminnelser
- **Kunden velger luker med `available_slots(type, hentelukeId)`.** Den viser bare luker i kundens område som har plass. For levering vises bare luker som starter minst `app_settings.min_processing_hours` (44 t) etter at hentingen er ferdig.
- **Bookingen er atomisk.** To kunder kan ikke ta siste plass samtidig. Kunden som kommer for sent, får `slot_full`. Én husstand kan bare ha én åpen ordre per hentetid. Avbestilling (`avbrutt`) og sletting gir plassen tilbake.
- **Kunder ser bare lukene på egne ordrer** i tabellen `time_slots`. Ledige luker hentes alltid med `available_slots`.
- **Utboksen `notifications`** får en rad når en ordre blir «På vei til kunde» eller «Levert». Den får også en rad når sjåføren skal ha påminnelsen 45 minutter før henting (`pg_cron`-jobben `vasko-sjafor-paminnelser`). Bare service role kan lese den.

## Endre skjemaet
- Lag en ny fil i `migrations/` med tidsstempel først (`20261205090000_add_slot_capacity.sql`). Endre aldri en migrering som allerede er kjørt.
- Legg til en test i `tests/rls.test.mjs` for hver ny regel.
- Kjør `npm test` her i mappen. Testene kjører alle migreringene i en Postgres i minnet og sjekker tilgangen som hver rolle.
- Kjør `sikkerhetsreviewer` før PR.

## Statuser
- **Status endres bare med `set_order_status(ordre_id, status)`** (RPC). Sjåføren kan flytte sin egen ordre ett steg fram. Admin kan sette hvilken som helst status, også tilbake og `avbrutt`.
- **Admin tildeler sjåfør** ved å oppdatere `orders.driver_id`. Sjåføren ser bare ordrer som er tildelt ham, og ser adresse og telefon bare for egne stopp samme dag.
- `driver_notified` settes av 45-minutterspåminnelsen (med service role), ikke fra appen.

| Database (`order_status`) | Sjåføren ser | Kunden ser | Push til kunden |
|---|---|---|---|
| `bestilt` | Ny ordre | Bestilt | |
| `sett` | Sett | Bestilt | |
| `pa_vei_til_henting` | På vei | Bestilt | |
| `hentet` | Hentet | Hentet | |
| `levert_renseri` | Levert rensen | Vaskes | |
| `hentet_fra_renseri` | Hentet fra rens | Vaskes | |
| `pa_vei_til_kunde` | På vei til kunde | På vei til deg | ✅ |
| `levert` | Levert | Levert | ✅ |
| `avbrutt` | (bare admin) | Avbrutt | |
