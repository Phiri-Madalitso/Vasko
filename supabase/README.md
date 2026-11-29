# Supabase (piloten)

Skjema, tilgangsregler (RLS) og tester for pilot-PWA-en. Se ADR 0004.

## Første gangs oppsett
1. **Lag prosjektet i Stockholm (eu-north-1)** (ADR 0004). Regionen kan ikke endres etterpå.
2. **Kjør skjemaet:** åpne SQL Editor, lim inn `migrations/20261129120000_pilot_init.sql` og kjør det.
3. **Slå av selvregistrering:** Authentication → Sign In / Providers → skru av «Allow new users to sign up». Sett minimum passordlengde til 12 tegn samme sted. (Brukere uten profil får ingen tilgang uansett, men det skal ikke kunne lages kontoer utenfra.)
4. **Lag brukerne** under Authentication → Users → Add user (e-post + passord, huk av «Auto Confirm User»):
   - kunde A, kunde B, én sjåfør og én admin.
5. **Gi brukerne rolle og profil** i SQL Editor. Bytt ut e-postene, og bruk **testadresser** til databehandleravtalen med Supabase er arkivert og pilotkundene har samtykket (ADR 0004):

```sql
insert into public.profiles (id, role, display_name, address_line, postal_code, phone)
select id, 'kunde', 'Kunde A', 'Testveien 1', '4625', '+47 00000000' from auth.users where email = 'kunde-a@eksempel.no';

insert into public.profiles (id, role, display_name, address_line, postal_code, phone)
select id, 'kunde', 'Kunde B', 'Testveien 2', '4625', '+47 00000000' from auth.users where email = 'kunde-b@eksempel.no';

insert into public.profiles (id, role, display_name)
select id, 'sjafor', 'Sjåfør' from auth.users where email = 'sjafor@eksempel.no';

insert into public.profiles (id, role, display_name)
select id, 'admin', 'Admin' from auth.users where email = 'admin@eksempel.no';
```

6. **Lag noen tidsluker** til adminsiden er ferdig:

```sql
insert into public.time_slots (kind, starts_at, ends_at) values
  ('henting',  '2026-12-01 17:00+01', '2026-12-01 19:00+01'),
  ('levering', '2026-12-04 17:00+01', '2026-12-04 19:00+01');
```

7. **Nøkler til `web/`:** Project Settings → API. Kopier Project URL og `anon`-nøkkelen inn i `web/.env.local` (se `web/.env.example`). **Aldri** `service_role`-nøkkelen i `web/`.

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
