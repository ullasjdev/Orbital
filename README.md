# ORBITAL — real-time Earth satellite explorer

Made by Ullas!

## Run it
Requires Node.js 22 or newer and an internet connection that can reach celestrak.org.

    npm ci
    npm run dev          # development, http://localhost:3000
    npm run build && npm start   # production

    npm test             # orbital maths checks
    npm run typecheck

## Architecture
| Layer | Files |
|---|---|
| Data fetching and caching (server) | `lib/server/celestrak.ts`, `app/api/satellites/route.ts` |
| Orbital maths (no rendering) | `lib/orbit/`, `workers/propagator.worker.ts` |
| Catalogue, clock, app state | `lib/catalog.ts`, `lib/clock.ts`, `lib/store.ts` |
| 3D scene | `components/scene/` |
| Interface | `components/ui/`, `components/Explorer.tsx` |

Flow: CelesTrak OMM JSON → server cache → browser → Web Worker (SGP4, about once a
second) → one GPU point cloud that interpolates between updates.

## Coordinates
SGP4 gives TEME kilometres. The scene maps (x, y, z) to (x, z, -y) in Earth radii, and
the Earth mesh is rotated by Greenwich sidereal time. `tests/orbit.test.ts` compares
positions with python-sgp4 and latitude/longitude/altitude with Astropy.

## Data rules
CelesTrak allows one download per data update (about 2 hours), answers repeats with
HTTP 403 and firewalls clients that keep erroring. The server caches to `.cache/`, so
do not delete it repeatedly. After an error it waits before trying again.
Host on a long-running Node server. Serverless hosts lose the cache between instances,
and their response size limits may reject the large Starlink and "active" groups.

## Accuracy
"Live" means SGP4 predictions for the current time, not telemetry from the spacecraft.
Accuracy falls as elements age and does not account for manoeuvres made after the epoch.

## Credits
- Orbital data: CelesTrak (https://celestrak.org)
- Earth day, night, water, relief textures: NASA-derived, from the `three-globe` package
- Cloud layer: Solar System Scope (https://www.solarsystemscope.com/textures/), CC BY 4.0,
  extracted from the three.js example textures. It is static, not live weather.

Check each image's terms before commercial use.
