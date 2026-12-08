# Vasko

Eksklusiv vaske- og rensetjeneste: «Oda for klesvask». Kunden bestiller i appen og setter tøyet utenfor døra, og vi henter, vasker og leverer det strøkent i en Vasko-boks. Pilot med rundt 50 kunder. To grunnleggere utvikler.

@docs/visjon.md
@docs/sikkerhet.md
@docs/arkitektur.md
@docs/stil.md

## Repo
- **Piloten** (ADR 0004): `web/` er PWA-en for kunde, sjåfør og admin (React + Vite + Supabase). `supabase/` har skjema og RLS. Oppgavefordelingen står i `docs/pilot-oppgaver.md`.
- `app/`: kundeapp etter piloten (Expo + TypeScript strict). Egne regler i `app/CLAUDE.md`.
- `server/`: etter piloten. ASP.NET Core .NET 10 (API + Razor for admin og sjåfør). Egne regler i `server/CLAUDE.md`.
- `docs/beslutninger/`: ADR-er. Les dem før du foreslår endringer i stack eller leverandører.

## Ufravikelige regler
1. **Sikkerhet først.** Dørkoder og adresser er like sensitive som husnøkler. Følg `docs/sikkerhet.md`. Er du i tvil, spør.
2. **Ingen hemmeligheter i kode eller Git.** Rør aldri `.env` (hooken blokkerer det). Nye variabelnavn legges i `.env.example`.
3. **Ingen ny leverandør eller pakke som ser persondata uten en ADR** (ADR 0003). Kundedata lagres og behandles i EU/EØS. Unntak i piloten står i ADR 0004: Supabase (USA-selskap, data lagret i Stockholm, overføring under SCC) og Cloudflare Pages (leverer `web/`, ser IP-adresser og forespørsler, men ikke kundedata).
4. **Stacken er bestemt** (ADR 0002, og ADR 0004 for piloten). Ikke foreslå alternativer uten at brukeren ber om det.
5. **Ikke bygg mer enn det som er bedt om.** Piloten har 50 kunder, så velg det enkleste som føles eksklusivt.
6. **Kode på engelsk, all tekst brukeren ser på norsk bokmål.**

## Arbeidsflyt
- Ny funksjon: bruk skillen `ny-funksjon` (plan → tester først → implementering → review).
- Databaseendring: `databaseendring`. Betaling og innlogging: `vipps-betaling`. SMS og push: `kundemeldinger`. UI: `vasko-design`. Utrulling: `deploy`.
- Før PR: kjør agenten `sikkerhetsreviewer`, og i tillegg `vasko-reviewer` hvis UI eller tekst er endret. Begge trenger diffen som input.
- Commit-meldinger på engelsk i imperativ: `Add pickup window to order`.

## Kommandoer
| | |
|---|---|
| Backend | `cd server && dotnet build && dotnet test && dotnet format --verify-no-changes` |
| App | `cd app && npm run verify` (tsc + ESLint + Jest) |
| Pilot-PWA | `cd web && npm run verify` (tsc + oxlint + Vitest) · `npm run dev` |
| Supabase | `cd supabase && npm test` (RLS-tester i Postgres i minnet) |
| Kjør lokalt | `cd server && dotnet run --project src/Vasko.Server` · `cd app && npx expo start` |

## Automatiske vakter (`.claude/settings.json`)
- **PreToolUse** `beskytt-hemmeligheter.mjs`: blokkerer `.env`-filer og innhold som ligner nøkler.
- **PostToolUse** `sjekk-etter-endring.mjs`: `dotnet format` på endrede `server/`-filer, `tsc` og ESLint på `app/`, og `tsc` og oxlint på `web/`.
- **Stop** `kjor-tester.mjs`: `dotnet test`, Jest, Vitest og RLS-testene for områdene som er endret. Feilende tester må rettes før du er ferdig.
- **CI** (`.github/workflows/ci.yml`): bygg, format, lint, tester, Docker og gitleaks på hver PR og på `main`. Produksjon deployes kun fra `main`. Cloudflare lager offentlige forhåndsvisninger per branch, uten Supabase-variabler (ADR 0004).

Blokkerer en hook noe, er det med vilje. Ikke prøv å gå rundt den. Fiks årsaken eller spør brukeren.
