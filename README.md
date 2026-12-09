# Naval Public Market Agricultural Price Watch

Weekly commodity prices for the Naval Public Market. Vendors submit prices, MASO staff review them, and the public sees the approved weekly highs.

Built with MongoDB, Express, React and Node.js. Prices in the demo are sample data.

## Features

- Public dashboard with weekly prices, search and trend charts
- Vendor portal for submitting prices
- Admin portal for approving prices, managing products, vendors and markets
- Daily, monthly, market and trend reports with PDF and Excel export

## Requirements

- Node.js 22+
- Docker Desktop (for MongoDB)

## Run locally

```
npm install
copy .env.example .env
npm run db:up
npm run dev
```

Open http://localhost:5173. The API runs on port 4000.

Reset the sample data with `npm run seed`.

## Production

```
npm run build
npm start
```

Set these in `.env` first:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | a long random string |
| `PUBLIC_URL` | the site address, e.g. `https://pricewatch.example.com` (used for HTTPS redirects, canonical links and the sitemap) |
| `TRUST_PROXY` | `1` when running behind a host proxy such as Render |
| `HOST` | `0.0.0.0` on a hosted server |

## Demo accounts

| Role | Login | Password |
| --- | --- | --- |
| Vendor | stall `A-01` | `vendor123` |
| Admin | `admin@maso.demo` | `admin123` |

## Notes

The build uses `esbuild-wasm` and `@rollup/wasm-node` (see `overrides` in `package.json`) because this machine blocks native build binaries. Remove the overrides on other machines if you prefer the native versions.
