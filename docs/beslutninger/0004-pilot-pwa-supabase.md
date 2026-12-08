# 0004 Piloten bygges som PWA på Supabase

**Status:** Vedtatt (2026-11-29). Erstatter ADR 0002 og **gjør et unntak fra ADR 0003 punkt 1** for piloten. Begge gjelder igjen når vi går videre fra piloten, med mindre en ny ADR sier noe annet.

## Kontekst
Piloten skal testes på et par kunder (kunde A og kunde B) før vi bruker tid på full stack. ADR 0002 (Expo + ASP.NET Core + Scaleway) krever app-butikker, Vipps-avtale, egen server og drift før første kunde kan bestille. Vi vil heller ha en app som koster 0 kr i drift, kan deles som en lenke og gir pushvarsler.

## Beslutning
| Del | Valg i piloten |
|---|---|
| Kunde, sjåfør og admin | Én PWA i `web/`: React + Vite + TypeScript strict, `vite-plugin-pwa` |
| Database, innlogging, sanntid | Supabase (gratisnivå), prosjekt i **Stockholm (eu-north-1)** |
| Tilgangskontroll | Row Level Security i Postgres (`supabase/migrations/`). Klienten er aldri til å stole på |
| Innlogging | E-post og passord. Brukerne lages på forhånd av oss i Supabase. Ingen selvregistrering |
| Push | Web Push (VAPID) sendt fra en Supabase Edge Function (se vilkår 5 om hvor den kjører) |
| Betaling | Utenfor piloten |
| Tester | Vitest |

`app/` og `server/` blir liggende urørt til vi går videre fra piloten.

## Ny underleverandør og unntak fra ADR 0003
ADR 0003 punkt 1 sier at kundedata bare behandles av leverandører i EU/EØS. Supabase Inc. er et amerikansk selskap, så piloten gjør et **uttrykkelig unntak**: dataene *lagres* i EU, men en amerikansk leverandør behandler dem.

| Leverandør | Land | Data de ser | Formål |
|---|---|---|---|
| Supabase (Supabase Inc., USA), drift på AWS i Stockholm | Data lagres i EU | Navn, e-post, adresse, telefon, ordre og tidsvinduer | Database og innlogging |
| Supabase Edge Functions, låst til Frankfurt (eu-central-1) | EU | Ordre-ID, mottaker-ID, meldingstype og push-abonnementer (persondata) | Sende pushvarsler |
| Nettleserens push-tjeneste (Apple, Google, Mozilla, Microsoft) | USA | Ingen persondata, bare generisk status | Pushvarsler (samme unntak som APNs/FCM i ADR 0003) |
| Cloudflare Pages (Cloudflare Inc., USA), globalt CDN | USA og globalt | Statiske filer og besøkendes IP-adresse. Ser ikke kundedata: de går direkte mellom nettleseren og Supabase | Levere appen (`web/`). Valgt 8. desember, se under |

### Hosting av `web/` (vedtatt 2026-12-08)
Vi valgte **Cloudflare Pages** fordi det er gratis også for kommersiell bruk, uten grense på trafikk, og sikkerhetsheaderne settes i `web/public/_headers`. Vi har bevisst valgt bort å kreve en europeisk leverandør for hosting av statiske filer i piloten, og godtar at Cloudflare ser besøkendes IP-adresser. Vurderes på nytt før lansering, sammen med resten av dette unntaket.

- Bygg: rotmappe `web`, kommando `npm run build`, output `dist`. Cloudflare bygger og deployer selv ved push til `main`, og lager en forhåndsvisning for hver branch.
- Miljøvariabler i Cloudflare: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` og `VITE_VAPID_PUBLIC_KEY`. Alle er offentlige. Aldri `service_role`.
- Ruter som `/admin/ordre/:id` virker fordi Cloudflare Pages behandler en side uten `404.html` som en single-page-app.
- Supabase: produksjonsadressen må stå i Authentication → URL Configuration (Site URL og Redirect URLs).
- Endres Supabase-prosjektet, må `connect-src` i `_headers` oppdateres.
- **Databehandleravtale:** Cloudflares DPA (med SCC) er en del av vilkårene. Last den ned og arkiver den i Drive.
- **Forhåndsvisninger** (`<branch>.<prosjekt>.pages.dev`) er offentlige. Sett Supabase-variablene bare for Production i Cloudflare, ikke for Preview, så kode som ikke er gjennomgått ikke snakker med ekte data. Bruk aldri `https://*.pages.dev/**` i Supabase Redirect URLs, fordi det treffer alle Cloudflare-kunder.
- Cloudflare deployer `main` uten å vente på CI. Slå derfor på branch protection på `main` (krev PR og grønne `web`, `supabase` og `gitleaks`).
- Ikke slå på Cloudflare Web Analytics eller Zaraz. Det er nye leverandører og tredjepartsskript.

**Vilkår for unntaket. Alle må være oppfylt før ekte kundedata legges inn:**
1. **Databehandleravtale:** Supabase sin DPA gjelder når vilkårene aksepteres. Last den ned og arkiver den i Drive.
2. **Overføringsgrunnlag:** Supabase overfører data til USA (og Singapore) under EUs standardkontraktsklausuler (SCC), som er tatt inn i DPA-en. Det er grunnlaget vi bygger på.
3. **Underleverandører:** gå gjennom Supabase sin liste over underleverandører (blant annet AWS, proxy/CDN foran API-et, plattformlogger og e-post fra Auth). Noter i Drive hvilke som ser persondata og hvor.
4. **Region:** Stockholm (eu-north-1), valgt 29. november. **Regionen kan ikke endres etter at prosjektet er opprettet.**
5. **Edge Functions:** Supabase kan ikke låse Edge Functions til Stockholm, men kan låse dem til en annen region. Vi låser dem til **Frankfurt (eu-central-1)** med `x-region`-headeren (eller `forceFunctionRegion=eu-central-1` i URL-en) i hvert kall. Med fast region sender Supabase ikke kallet videre til en annen region, heller ikke ved driftsstans, så funksjonen kjører aldri utenfor EU. Funksjonen får likevel persondata, så:
   - Den startes av en `pg_cron`-jobb som kaller den med `pg_net` hvert minutt, uten kropp. Den henter selv meldinger fra utboksen med `claim_notifications()`, og får bare `{ id, order_id, recipient_id, kind }`.
   - Den leser bare `push_subscriptions` for mottakeren. **Aldri** navn, adresse, telefon eller tidsluker, selv om service role-nøkkelen gir tilgang.
   - Push-teksten er generisk (skillen `kundemeldinger`).
   - En funksjon som må se mer, krever en ny ADR.
6. **Til da brukes bare testadresser.**

**Kjent risiko:** Supabase kan som amerikansk selskap i teorien pålegges å utlevere data (CLOUD Act), selv om de ligger i EU. Det aksepteres for en pilot med få, informerte testkunder og vurderes på nytt før lansering.

## Avvik fra `docs/sikkerhet.md` i piloten
- **Dørkode samles ikke inn.** Bare plassering («ved døra»). Da trengs ikke feltkryptering av dørkoder ennå.
- **Adresse og telefon krypteres ikke per felt.** De beskyttes med RLS: kunden ser sine egne, admin ser alle, og sjåføren ser den bare for egne stopp med en luke i dag (som tabellen i `sikkerhet.md` §1). Supabase krypterer disken.
- **Sesjonstokenet ligger i nettleserens `localStorage`** (supabase-js). Derfor må hostingen sette CSP og de andre sikkerhetsheaderne fra `sikkerhet.md` §7.
- **Ingen hemmelige nøkler i `web/`.** Bare Supabase-URL og den offentlige `anon`-nøkkelen, som er laget for å ligge i klienten. `service_role`-nøkkelen og VAPID-privatnøkkelen ligger bare som hemmeligheter i Supabase.
- Pushvarsler følger `kundemeldinger`: ingen adresse, ingen tider, ingen navn.

## Konsekvenser
- ➕ 0 kr i drift, ingen app-butikk og én kodebase for alle tre roller.
- ➕ Sanntid og innlogging er ferdige tjenester, så vi kan bruke tiden på flyten.
- ➖ Web Push på iPhone virker bare når appen er lagt til på hjemskjermen (iOS 16.4+). Kundene må hjelpes med det.
- ➖ Sikkerheten står og faller på RLS-policyene. Alle endringer i `supabase/migrations/` skal gjennom `sikkerhetsreviewer`.
- ➖ Koden må skrives om eller flyttes hvis vi går tilbake til ADR 0002 etter piloten.
