# Catlas Map (OpenStreetMap) Setup

How the real app map works. This replaces Google Maps. Read `docs/PRODUCT.md`
(Navigation behaviour) for what the map must do, and `docs/ARCHITECTURE.md` for
where it sits in the system.

The landing page hero animation is separate: it is a hand-drawn SVG in
`apps/web/src/components/landing/map-animation.tsx` and does not use this setup.

## Decision

| Layer       | Choice                                                            |
| ----------- | ----------------------------------------------------------------- |
| Base map    | OpenStreetMap raster tiles, rendered with Leaflet                 |
| Route trail | OSRM (local dev) or OpenRouteService (production walking routes)  |
| Distance    | Haversine in `apps/web/src/lib/geo.ts` (no key, no dependency)    |
| View mode   | 2D only, no tilt, no 3D buildings                                 |
| Loading     | Lazy, only on `/navigate/[id]` and `/map`; never on the home page |

Why OpenStreetMap: it is free, it needs no Google billing account, and its
licence allows the tile display Catlas needs as long as the attribution stays
visible.

## What the data already provides

`docs/DATA-MODEL.md` stores `lat` and `lng` on both `Building` and `Location`.
No schema change is needed. The map only needs:

- The destination `lat` and `lng`.
- The user's device position from the browser Geolocation API.
- A route polyline from a routing service (or a straight line as a fallback).

## Step 1: Install Leaflet

Leaflet is the standard, lightweight renderer for OpenStreetMap tiles. It is
about 42 kB gzipped and works on slow connections.

```bash
pnpm --filter @catlas/web add leaflet
pnpm --filter @catlas/web add -D @types/leaflet
```

Leaflet needs its stylesheet. Import it once in the map component:

```ts
import 'leaflet/dist/leaflet.css';
```

If the project policy requires approval before adding dependencies, get the
owner's sign-off first. Leaflet is the only new runtime dependency.

## Step 2: Environment variables

The base OSM tiles work with no key. Add these only if you use a paid tile
provider or server-side routing.

**apps/web/.env.example**

```
NEXT_PUBLIC_OSM_TILE_URL=
OPENROUTE_SERVICE_API_KEY=
```

- `NEXT_PUBLIC_OSM_TILE_URL` is optional. Leave it empty to use the default
  `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. Set it when you move to a
  tile provider for production traffic.
- `OPENROUTE_SERVICE_API_KEY` is server-only. Do not prefix it with
  `NEXT_PUBLIC_`. It is used by the routing route handler, never the browser.

Remove `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` from the web app and
`GOOGLE_MAPS_SERVER_API_KEY` from the API. Both are unused after this change.

## Step 3: Distance and bearing helpers

`apps/web/src/lib/geo.ts` holds the pure helpers. They need no map library, so
they also power the Near me list and the distance badge.

- `distanceInMetres(from, to)` uses the Haversine formula.
- `bearingInDegrees(from, to)` returns 0 to 360, where 0 is north.
- `sortNearbyBuildings(origin, buildings)` drops buildings without coordinates
  and sorts the rest by distance.

These are implemented and tested. Run them with:

```bash
pnpm --filter @catlas/web test
```

## Step 4: Load the map only when needed

Next.js server rendering cannot run Leaflet, so the map is a client component
loaded with `next/dynamic` and `ssr: false`. Load it on tap so a slow connection
does not download map code on the home page.

The School building and location editors also use Leaflet:
`coordinate-map-picker.tsx` loads the map only after the user taps
`Pick on map`, fills latitude and longitude from an OSM click or the device
location, and keeps the attribution visible. Shared tile URL and attribution
helpers live in `apps/web/src/lib/osm-map.ts`. For students, Leaflet is loaded
only on the navigate page (`/navigate/[id]`) and the standalone campus overview
(`/map`).

The standalone campus map uses `campus-map-view.tsx` with `campus-pin.tsx`,
`campus-map-screen.tsx` and `campus-location-status.tsx`. Helpers in
`apps/web/src/lib/student/campus-map.ts` group places that share one coordinate
into one visible pin, keep every unique place name as a readable label and list
the related places in the selected-place sheet, validate coordinates, fit the
user's position into the initial view only when it is within 25 km of a pin, and
fall back to `CAMPUS_REFERENCE_COORDINATE` when there are no pins. Buildings
stay first when they share a point with a location. Zoom in, zoom out and
recenter controls sit on the map; tapping a pin opens the place sheet with
opening hours, description and a link to `/location/[id]`. Shared coordinates
come from the School's building records; fix duplicate coordinates in the
dashboard rather than editing them on the map.

The Home location label uses the device's actual GPS coordinates. It shows the
coordinates and distance to the nearest building with school-provided
coordinates; it does not treat the school name as the user's location.

```tsx
// apps/web/src/components/map/map-view.tsx
'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

type MapViewProps = {
  origin: {
    lat: number;
    lng: number;
  };
  destination: {
    lat: number;
    lng: number;
  };
  route?: Array<[number, number]>;
};

export function MapView({ origin, destination, route }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let map: import('leaflet').Map | undefined;
    let cancelled = false;

    async function start() {
      const leaflet = await import('leaflet');
      const leafletModule = leaflet.default ?? leaflet;

      if (cancelled || !containerRef.current) {
        return;
      }

      map = leafletModule
        .map(containerRef.current, {
          zoomControl: false,
        })
        .setView([origin.lat, origin.lng], 16);

      leafletModule
        .tileLayer(
          process.env.NEXT_PUBLIC_OSM_TILE_URL ??
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        )
        .addTo(map);

      leafletModule
        .circleMarker([origin.lat, origin.lng], {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: '#1d4ed8',
          fillOpacity: 1,
        })
        .addTo(map);

      leafletModule.marker([destination.lat, destination.lng]).addTo(map);

      if (route && route.length > 1) {
        leafletModule
          .polyline(route, {
            color: '#dc2626',
            weight: 5,
            opacity: 0.9,
          })
          .addTo(map);
      }
    }

    void start();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [origin.lat, origin.lng, destination.lat, destination.lng, route]);

  return <div className="map-canvas" ref={containerRef} />;
}
```

Mount it behind a tap:

```tsx
// apps/web/src/app/(app)/navigate/[id]/page.tsx
'use client';

import dynamic from 'next/dynamic';

const MapView = dynamic(
  () => import('@/components/map/map-view').then((module) => module.MapView),
  {
    ssr: false,
    loading: () => <p>Loading map...</p>,
  },
);
```

## Step 5: Draw the red route trail

OSM tiles are only the background. They do not produce a walking route. Pick a
routing service and proxy it through a server route so the key stays secret.

| Provider         | Walking | Key            | Notes                                 |
| ---------------- | ------- | -------------- | ------------------------------------- |
| OSRM public demo | Limited | No             | Local dev only, rate-limited, no SLA  |
| OpenRouteService | Yes     | Yes, free tier | 2,000 requests a day, good for launch |
| Self-hosted OSRM | Yes     | No             | Full control, needs a server          |

`apps/web/src/app/api/route/route.ts` uses OpenRouteService when
`OPENROUTE_SERVICE_API_KEY` is set. In local development without the key it
falls back to the public OSRM demo server; production without the key returns
503 and the page uses straight-line distance and compass direction. Route
responses are never cached. The default map view and demo campus reference are
`7.7915, 5.5087` (FUOYE Ikole Campus).

OpenRouteService proxy example:

```ts
// apps/web/src/app/api/route/route.ts
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const body = await request.json();
  const key = process.env.OPENROUTE_SERVICE_API_KEY;

  if (!key) {
    return NextResponse.json(
      {
        message: 'Routing is not configured.',
      },
      {
        status: 503,
      },
    );
  }

  const response = await fetch(
    'https://api.openrouteservice.org/v2/directions/foot-walking/geojson',
    {
      method: 'POST',
      headers: {
        Authorization: key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        coordinates: [
          [body.origin.lng, body.origin.lat],
          [body.destination.lng, body.destination.lat],
        ],
      }),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    return NextResponse.json(
      {
        message: 'Routing failed.',
      },
      {
        status: 502,
      },
    );
  }

  const data = await response.json();
  const coordinates: Array<[number, number]> =
    data.features[0].geometry.coordinates.map(
      ([lng, lat]: [number, number]) => [lat, lng],
    );

  return NextResponse.json({
    coordinates,
  });
}
```

If routing fails, fall back to the straight-line distance and a compass
direction, as `docs/PRODUCT.md` describes. Never cache route responses.

## Step 6: GPS and off-trail behaviour

The rules are in `docs/PRODUCT.md` (Navigation behaviour). Implement them in
`apps/web/src/hooks/use-off-trail.ts` and
`apps/web/src/hooks/use-offline-location.ts`:

- Watch position with `navigator.geolocation.watchPosition`.
- Count as off the trail only beyond 30 m (or twice the GPS accuracy, whichever
  is larger) for at least 5 seconds.
- Wait at least 20 seconds after a re-route before another.
- Stop after 5 automatic re-routes and show a Re-route button.
- Show "Readjusting and redirecting trail" while re-routing.
- Show "GPS signal is weak" and keep the last good position when accuracy is
  poor. Filter small jitter around the blue dot, and do not use a coarse or
  far-from-campus device reading as a live walking start in the current campus
  navigation flow.
- Arrive within 20 m of the destination and show the arrival message with the
  happy cat.

If location permission is denied or the device reading is too approximate, do
not block the page. Show the destination pin, the building details, and a "Where
are you now?" picker. A Change start control stays available even when location
succeeds so the start can be set manually.

**Future update:** allow a walking route to begin outside the campus area and
continue to a campus destination such as a school gate. The current flow keeps
starts within the campus area; expanding the route beyond it is deferred.

## Step 7: Near me

`/near-me` uses the same `geo.ts` helpers:

1. Ask for the device position.
2. Load the school's `Location` rows with `lat` and `lng`.
3. Call `sortNearbyBuildings(position, locations)`.
4. Render the sorted list, nearest first.
5. Handle denied and unavailable location states with a clear message.

## Step 8: Low data mode

`docs/PRODUCT.md` requires low data mode to load the map only after a tap. Use
`apps/web/src/hooks/use-low-data.ts` to skip the map, the tiles and the route
request until the user taps. Serve small images through Cloudinary.

## Step 9: Tile usage policy and attribution

OpenStreetMap's public tile server is for light use. It is not a free CDN for a
large app.

- Keep the attribution visible on every map.
- Do not bulk-download or prefetch tiles.
- For the 300,000-user target, use a tile provider (MapTiler, Stadia Maps,
  Thunderforest) or self-host tiles. Set the provider URL in
  `NEXT_PUBLIC_OSM_TILE_URL`.
- Respect the provider's rate limits and terms.

## Step 10: Tests

- `apps/web/tests/geo.test.ts` covers distance, sorting and missing coordinates.
- `apps/web/tests/campus-map.test.tsx` covers pin validation, coordinate dedupe,
  the 25 km user fit rule, pin escaping and location status messages.
- `apps/web/tests/campus-map-screen.test.tsx` covers empty, missing-coordinate
  and unavailable states, geolocation permission and retry, low data mode, and
  the selected place sheet.
- Add a test that the routing route handler rejects a missing key.
- Add a test that the navigate map component loads only after a tap when low
  data mode is on.

## Step 11: Remove the Google Maps leftovers

- Remove the unused `@googlemaps/google-maps-services-js` dependency from
  `apps/api/package.json` with
  `pnpm --filter @catlas/api remove @googlemaps/google-maps-services-js`.
- The Google Maps env vars are already removed from both `.env.example` files.
- The `apps/web/src/lib/google-maps.ts` stub is already replaced by
  `lib/osm-map.ts`.
- Restrict any tile-provider key to the Catlas domains.

## Definition of done

- The map loads only on `/navigate/[id]` and `/map`, and only after a tap in low
  data mode.
- The blue user dot, red destination pin, red trail and distance are correct.
- Off-trail, weak GPS, denied location and arrival follow the rules above.
- The OSM attribution is visible.
- No Google Maps key is needed to run the app.
- Tests pass, and no route response is cached.
