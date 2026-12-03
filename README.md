# GPS Map Matching Demo

A small, reproducible demo of **GPS map matching**: noisy location samples are sent to the OSRM Match service and compared with the returned road-network geometry on an interactive map.

The sample trace is synthetic and intended for demonstration. It is not collected from a real person, vehicle, or employer system.

## Visual overview

![Conceptual preview of raw GPS observations and a matched road path](./docs/demo-preview.svg)

[View the map-matching flow diagram](./docs/map-matching-flow.svg). The preview above is an explanatory illustration, not a screenshot or a captured OSRM response.

## What this demonstrates

- The difference between raw GPS observations and a road-snapped matched trace
- A real request to the OSRM Match API (not a hand-drawn replacement route)
- Timestamp and per-point GPS uncertainty (radius) parameters
- Handling of unmatched traces, API failures, and malformed responses
- A small test suite for request construction and response parsing

## Run locally

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

Click **Run map matching** to send the sample trace to the public OSRM demo server. The page initially shows the raw synthetic observations; the matched line appears only after a successful API response.

## How it works

1. The app loads a deterministic synthetic trace around central Berlin.
2. Each observation contains longitude, latitude, a Unix timestamp, and a 35 m uncertainty radius. The 35 m value is illustrative; it is not measured device accuracy.
3. The browser builds an OSRM Match API request with GeoJSON geometry.
4. The response's matching geometries are drawn separately from the original observations.

The Match service uses the supplied trace and the road network to infer a plausible route. It does **not** recover the exact path with certainty. Results depend on the quality of the observations and the available OpenStreetMap road data.

## API request

The demo uses:

```text
https://router.project-osrm.org/match/v1/driving/{coordinates}
```

with `geometries=geojson`, `overview=full`, `steps=false`, `tidy=true`, per-point `radiuses`, and Unix `timestamps`. OSRM interprets each radius as a standard deviation for GPS precision, so the demo's 35 m value is a configurable synthetic assumption, not a sensor measurement.

## Important limitations

- The public OSRM demo server is a shared service. It has no availability guarantee and may rate-limit requests.
- OpenStreetMap map tiles and data are subject to their respective usage policies. Attribution is shown on the map.
- This is an educational example, not a production tracking pipeline. A production system needs a self-hosted or contracted routing service, privacy controls, observability, retention policies, and domain-specific handling of gaps and outliers.
- GPS noise is synthetic. The demo should not be used to evaluate a device, tracking provider, or matching algorithm scientifically.

## Tests

```bash
npm test
```

The tests cover coordinate serialization, request URL construction, and safe extraction of matching geometries. They do not call the external OSRM service.

## Stack

- JavaScript ES modules
- Vite
- Leaflet
- OSRM Match API
- Node.js built-in test runner

## License

MIT. See [LICENSE](./LICENSE).
