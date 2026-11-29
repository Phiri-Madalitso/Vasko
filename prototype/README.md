# Vasko – prototype

Den klikkbare prototypen som QR-koden på brosjyrene peker til:
https://phiri-madalitso.github.io/Vasko/

- `index.html`: hele prototypen i én fil (skrifter og bilder er bakt inn), fra «Hva skal vi vaske?» til levert, med gründervideo og e-post for tilbakemelding til slutt.
- `grundere-v2.mp4` og `grundere-forside.jpg`: gründervideoen og stillbildet som vises før den spilles.

Siden sender ingen data noe sted. Adresse og svar blir bare liggende i nettleseren til den som tester, og innstillingene for Plausible og Google-skjema er tomme.

## Endre og publisere
Rediger filene her på `main` (via PR). Når en endring i `prototype/` merges, publiserer `.github/workflows/prototype-pages.yml` mappen til GitHub Pages. Endringer her utløser ikke deploy til Scaleway, fordi `deploy.yml` ignorerer `prototype/**`.

Åpne `index.html` direkte i nettleseren for å se den lokalt.
