# Go This Year

**Live at [gothisyear.com](https://gothisyear.com)**

Plan a trip from one place to another, with stops in between. See the likely cost, the time, the weather and the papers, then what to set aside each month until you leave.

Free, no account, no cookies, no AI and no server. The build is a folder of static files that any free static host can serve.

## Run it

```
npm install
npm run dev      # http://localhost:5180
npm test
npm run build    # static site in dist/
```

## How it works

- **Routing** runs in the browser over road and rail graphs built from Natural Earth (`src/engine/graph.ts`).
- **Prices** come from one file of stated assumptions, `src/engine/model.ts`, moved to each country by World Bank price levels (`src/engine/cost.ts`). The tests check flight fares against published OAG averages, and road distances against known ones.
- **Trips** are kept in `localStorage`. A shared link carries the whole trip in the part after `#`, which browsers do not send to a server.
- **The globe** is three.js. Every vehicle and landmark is drawn in code in `src/globe/models.ts`, so adding one is a few lines.

`npm run data` downloads the open sources again and rebuilds `public/data` and `public/tex`. Run it every few months to refresh exchange rates and visa rules.

## Analytics

The live site counts visits and records anonymous session replays with PostHog with memory only storage (no cookies), with every typed field masked. Nothing is sent from `localhost`. See `src/ui/track.ts` and `public/privacy.html`.

## Known limits

Prices are estimates, not offers. The rail map does not say which lines carry passengers. Small roads are missing. Visa fees are typical figures, not looked up by country. Fuel prices are group averages outside a few countries.

## Contributing

Pull requests are welcome: price fixes, missing places, routes, translations, the drawings. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Every change is reviewed by the owner before it is merged, and `main` deploys to gothisyear.com on its own.

## Licences

Code: MIT, copyright Augusta Bhardwaj. The data keeps its own licences, and these need credit wherever the site is hosted: GeoNames (CC BY 4.0), World Bank (CC BY 4.0), ExchangeRate-API (attribution), Terrain Tiles (see the registry page), University of Delaware climate data via NOAA PSL. Natural Earth and OurAirports are public domain. Passport Index dataset is MIT. Overpass is under the SIL Open Font Licence, Lucide icons under ISC.
