# 0004 Piloten bygges som PWA på Supabase

**Status:** Vedtatt (2026-11-29). Erstatter ADR 0002 og **gjør et unntak fra ADR 0003 punkt 1** for piloten. Begge gjelder igjen når vi går videre fra piloten, med mindre en ny ADR sier noe annet.

## Kontekst
Piloten skal testes på et par kunder (kunde A og kunde B) før vi bruker tid på full stack. ADR 0002 (Expo + ASP.NET Core + Scaleway) krever app-butikker, Vipps-avtale, egen server og drift før første kunde kan bestille. Vi vil heller ha en app som koster 0 kr i drift, kan deles som en lenke og gir pushvarsler.

## Beslutning
| Del | Valg i piloten |
|---|---|
| Kunde, sjåfør og admin | Én PWA i `web/`: React + Vite + TypeScript strict, `vite-plugin-pwa` |
| Database, innlogging, sanntid | Supabase (gratisnivå), prosjekt i en **EU-region (Frankfurt eller Paris)** |
| Tilgangskontroll | Row Level Security i Postgres (`supabase/migrations/`). Klienten er aldri til å stole på |
| Innlogging | E-post og passord. Brukerne lages på forhånd av oss i Supabase. Ingen selvregistrering |
| Push | Web Push (VAPID) sendt fra en Supabase Edge Function med regional kjøring i samme EU-region |
| Betaling | Utenfor piloten |
| Tester | Vitest |

`app/` og `server/` blir liggende urørt til vi går videre fra piloten.

## Ny underleverandør og unntak fra ADR 0003
ADR 0003 punkt 1 sier at kundedata bare behandles av leverandører i EU/EØS. Supabase Inc. er et amerikansk selskap, så piloten gjør et **uttrykkelig unntak**: dataene *lagres* i EU, men en amerikansk leverandør behandler dem.

| Leverandør | Land | Data de ser | Formål |
|---|---|---|---|
| Supabase (Supabase Inc., USA), drift på AWS i valgt EU-region | Data lagres i EU | Navn, e-post, adresse, ordre og tidsvinduer | Database, innlogging, Edge Functions |
| Nettleserens push-tjeneste (Apple, Google, Mozilla, Microsoft) | USA | Ingen persondata, bare generisk status | Pushvarsler (samme unntak som APNs/FCM i ADR 0003) |
| Hosting av `web/` | Velges i oppgave B1 | Statiske filer, besøkendes IP-adresse | Levere appen. Legges inn her før første deploy |

**Vilkår for unntaket. Alle må være oppfylt før ekte kundedata legges inn:**
1. **Databehandleravtale:** Supabase sin DPA gjelder når vilkårene aksepteres. Last den ned og arkiver den i Drive.
2. **Overføringsgrunnlag:** Supabase overfører data til USA (og Singapore) under EUs standardkontraktsklausuler (SCC), som er tatt inn i DPA-en. Det er grunnlaget vi bygger på.
3. **Underleverandører:** gå gjennom Supabase sin liste over underleverandører (blant annet AWS, proxy/CDN foran API-et, plattformlogger og e-post fra Auth). Noter i Drive hvilke som ser persondata og hvor.
4. **Region:** Frankfurt eller Paris. **Regionen kan ikke endres etter at prosjektet er opprettet.** Ligger prosjektet utenfor EU, må det lages på nytt.
5. **Edge Functions** kjøres med regional kjøring i samme region som databasen, ikke globalt.
6. **Til da brukes bare testadresser.**

**Kjent risiko:** Supabase kan som amerikansk selskap i teorien pålegges å utlevere data (CLOUD Act), selv om de ligger i EU. Det aksepteres for en pilot med få, informerte testkunder og vurderes på nytt før lansering.

## Avvik fra `docs/sikkerhet.md` i piloten
- **Dørkode samles ikke inn.** Bare plassering («ved døra»). Da trengs ikke feltkryptering av dørkoder ennå.
- **Adresse krypteres ikke per felt.** Den beskyttes med RLS: kunden ser sin egen, admin ser alle, og sjåføren ser den bare for egne stopp med en luke i dag (som tabellen i `sikkerhet.md` §1). Supabase krypterer disken.
- **Sesjonstokenet ligger i nettleserens `localStorage`** (supabase-js). Derfor må hostingen sette CSP og de andre sikkerhetsheaderne fra `sikkerhet.md` §7.
- **Ingen hemmelige nøkler i `web/`.** Bare Supabase-URL og den offentlige `anon`-nøkkelen, som er laget for å ligge i klienten. `service_role`-nøkkelen og VAPID-privatnøkkelen ligger bare som hemmeligheter i Supabase.
- Pushvarsler følger `kundemeldinger`: ingen adresse, ingen tider, ingen navn.

## Konsekvenser
- ➕ 0 kr i drift, ingen app-butikk og én kodebase for alle tre roller.
- ➕ Sanntid og innlogging er ferdige tjenester, så vi kan bruke tiden på flyten.
- ➖ Web Push på iPhone virker bare når appen er lagt til på hjemskjermen (iOS 16.4+). Kundene må hjelpes med det.
- ➖ Sikkerheten står og faller på RLS-policyene. Alle endringer i `supabase/migrations/` skal gjennom `sikkerhetsreviewer`.
- ➖ Koden må skrives om eller flyttes hvis vi går tilbake til ADR 0002 etter piloten.
