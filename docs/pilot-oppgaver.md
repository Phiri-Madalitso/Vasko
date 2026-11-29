# Pilot: fordeling av kundedelen

Fra tavla 29. november. Stack og avgrensning: ADR 0004. Statusene og hvem som får push: `supabase/README.md`.

## Slik deler vi
Kundedelen er delt i to halvdeler som bare møtes i **ordren**:

- **Person A** lager ordren: bestillingsflyten under `/bestill`.
- **Person B** leser ordren: hjemside, «Følg bestillingen», push og alt oppsett.

```
 A: /bestill ─► vask ─► tid ─► plassering ─► oppsummering ─► sender ──createOrder()──┐
                                                                                    ▼
 B: /  (hjemside) ◄── listMyOrders()      /ordre/:id ◄── getOrder() + subscribeToOrder()
```

### Felles filer: endres bare etter en prat
| Fil | Hva |
|---|---|
| `web/src/domain/order.ts` | Kontrakten: `OrderDraft`, `Order`, statuser og forenklet kundestatus |
| `web/src/data/orders.ts` | Alle kall mot Supabase |
| `web/src/App.tsx` | Rutene |
| `supabase/migrations/` | Skjema og tilgang. Alltid ny fil, alltid test, alltid `sikkerhetsreviewer` |

Alt annet eier dere hver for dere: A i `web/src/features/bestilling/`, B i `web/src/features/oversikt/` og `web/src/sw.ts`.

### Kom i gang
```bash
cd web
npm install
cp .env.example .env.local   # fyll inn URL og anon-nøkkel fra Supabase (B1)
npm run dev
```

### Arbeidsflyt
- Én branch per oppgave: `a/velg-vask`, `b/folg-bestilling`.
- `cd web && npm run verify` før PR. Den andre godkjenner PR-en.
- Skjermene finnes allerede som skall med riktig tittel og «Neste»-knapp, så hele flyten kan klikkes gjennom fra første dag. Hver fil har en kommentar som sier hvilken oppgave den hører til.

## Person A: bestillingsflyten
| # | Oppgave | Fil | Ferdig når |
|---|---|---|---|
| A1 | **Velg vask.** Hverdagsklær. To valg: «Følg bruksanvisningen» eller «Egendefinert». Egendefinert viser temperatur (30/40/60) og parfymefritt (av/på) | `ChooseWashScreen.tsx` | `draft.preferences` er satt, og «Neste» er aktiv |
| A2 | **Velg tid.** Hente- og leveringsluker som bokser fra `listAvailableSlots('henting')`, deretter `listAvailableSlots('levering', pickupSlot.id)`. Databasen skjuler fulle luker og for tidlige leveringer. Tomtilstand hvis ingenting er ledig | `ChooseTimeScreen.tsx` | Begge luker valgt. Tekst med `formatSlot()` |
| A3 | **Plassering.** «Ved døra» valgt. «Bod» og «Garasje» vises nedtonet som «kommer snart» | `PlacementScreen.tsx` | Ser ferdig ut. Bare `'dor'` kan sendes |
| A4 | **Oppsummering.** Alle valg, med «Endre» tilbake til hvert steg | `SummaryScreen.tsx` | «Bestill henting» sender til lastesiden |
| A5 | **Lasteside.** Rolig tekst og skeleton, ingen spinner alene. Feilmelding med «Prøv igjen». Ved `OrderRejectedError` med `slot_full` (noen tok siste plass): tilbake til tidsvalget med en forklaring | `SubmittingScreen.tsx` | Ordren lagres én gang og kunden havner på `/ordre/:id` |

## Person B: oppsett, oversikt og varsling
| # | Oppgave | Hvor | Ferdig når |
|---|---|---|---|
| B1 | **Oppsett.** Følg `supabase/README.md`: region, skjema, kunde A og B, sjåfør, admin og noen tidsluker. Velg gratis hosting for `web/` (statiske filer, HTTPS) og legg det inn i ADR 0004 før første deploy. Sett sikkerhetsheadere der: CSP med `connect-src` bare til Supabase-URL-en, `X-Content-Type-Options`, `Referrer-Policy` og HSTS | Supabase og hosting | Begge kan logge inn som kunde A lokalt og på lenken, og headerne er på plass |
| B2 | **Hjemside.** Aktiv ordre med forenklet status (`toCustomerStatus`) og lenke til den. Tomtilstand: én setning og «Bestill henting» | `HomeScreen.tsx` | Viser riktig ordre for A og ingen for B |
| B3 | **Følg bestillingen.** De fem stegene i `CUSTOMER_STATUSES` med det aktive markert. Oppdateres live med `subscribeToOrder()` | `TrackOrderScreen.tsx` | Endre status i Supabase, og skjermen oppdateres uten å laste på nytt |
| B4 | **Push.** (1) VAPID-nøkler: den offentlige i `.env.local`, den private som Supabase-hemmelighet. (2) Be om tillatelse på «Følg bestillingen» og lagre i `push_subscriptions`. (3) `push`- og `notificationclick`-handler i `sw.ts`. (4) Edge Function `send-push`, låst til Frankfurt med `x-region: eu-central-1`. Databasen legger allerede meldinger i utboksen `notifications`. En `pg_cron`-jobb kaller funksjonen hvert minutt med `pg_net`. Funksjonen kaller `claim_notifications()`, sender, og kvitterer med `complete_notification(id, ok)`. Ny innsending med backoff skjer av seg selv. Den leser bare mottakerens `push_subscriptions` (ADR 0004, vilkår 5). Nøkkelen pg_cron bruker for å kalle funksjonen, hentes fra Supabase Vault, ikke skrevet rett i `cron.schedule` (den lagres i klartekst). Sender bare når `notifiesCustomer(status)` er sann. Tekst fra skillen `kundemeldinger`, uten navn, adresse eller tid | `sw.ts`, `supabase/functions/` | Kunde A får varsel ved «På vei til deg» og «Levert», og ikke ved «Hentet» |
| B5 | **Legg til på hjemskjermen.** Kort veiledning for iPhone (Del → Legg til på Hjem-skjerm). Vises bare når appen ikke kjører som installert app | `features/oversikt/` | Testet på en ekte iPhone |

**Rekkefølge:** A og B starter samtidig. B1 må være ferdig før noen kan teste mot ekte data, så B tar den først (ca. en time). A kan bygge A1, A3 og A4 uten database.

## Etter kundedelen (ikke fordelt ennå)
- **Sjåfør:** ser ordrene admin har tildelt ham og flytter status med `set_order_status()`. 45 minutter før henting får han en påminnelse, og `driver_notified` hindrer at den sendes to ganger. Påminnelsen er et generisk pushvarsel («Ny henting. Se detaljer i Vasko.»). Ordre, adresse, hentetid og leveringstid vises bare i appen etter innlogging (sikkerhet.md §2). Sjekkliste med de sju statusene. Tilgangen finnes allerede i RLS: adressen og telefonen ser sjåføren bare for egne stopp samme dag.
- **Admin:** status på kunder og sjåfører (situasjonsforståelse) via `order_status_events`, tildeling av sjåfør, avbryting og oppsett av tidsluker.

## Algoritmer og datavalg
Valgt 29. november for å tåle vekst uten omskriving. Migreringen `20261129180000_slots_capacity_notifications.sql` har det som trengs nå.

| Funksjon | Valg | Status |
|---|---|---|
| Tidsluker | Kapasitet per luke og atomisk booking (`booked < capacity` i samme `UPDATE`). Avbestilling gir plassen tilbake | Ferdig |
| Område | Postnummer → område. Lukene tilhører et område (faste ruter per bydel) | Ferdig |
| Behandlingstid | `app_settings.min_processing_hours` (44 t) mellom henting og levering | Ferdig |
| Ordrestatus | Tilstandsmaskin via `set_order_status()` | Ferdig |
| Innsikt for admin | Hendelseslogg uten endringer, og `order_status_durations` (tid per status) | Ferdig |
| Varsler | Utboks med unik nøkkel per ordre og type, `SKIP LOCKED` og eksponentiell backoff (2–16 min, 5 forsøk) | Ferdig i databasen, sending i B4 |
| Påminnelse 45 min | `pg_cron` hvert minutt → `enqueue_driver_reminders()` | Ferdig i databasen, sending i B4 |
| Indekser | B-tree på det som spørres, og delvise indekser på åpne ordrer og ledige luker | Ferdig |
| Sjåførrute | Sorter etter tidsvindu og nærmeste nabo, senere 2-opt, ved flere sjåfører OR-Tools/VROOM. Haversine på koordinater fra Kartverket (krever ADR) | Etter piloten |
