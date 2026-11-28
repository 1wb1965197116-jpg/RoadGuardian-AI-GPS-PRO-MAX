# RoadGuardian AI GPS PRO MAX

Mobile-first web/PWA starter for the RoadGuardian concept.

## Run
- Node.js 20+
- `npm start`
- Open `http://localhost:3000`
- Health: `/health`

## Included in this first preview
- GPS position and browser geolocation speed estimate
- User-entered speed limit and configurable overspeed warning
- Voice announcements using browser speech synthesis
- OpenStreetMap map display, place search and demo OSRM route
- Nearby mapped fuel, restaurant, cafe and restroom searches (Overpass)
- U.S. National Weather Service point forecast and active alerts
- Local parking memory with optional note
- Local timestamped driving-event log and CSV export
- Ticket/statute question interface with official New Jersey legal portals
- Basic installable PWA shell

## Important boundaries
This is an initial functional foundation, not a production-certified navigation, legal, telematics or emergency-response system. Public OSM/OSRM/Overpass endpoints have usage policies, availability limits and no service-level guarantee. GPS speed and position may be inaccurate. Speed limit is manually entered: no verified automatic speed-limit or camera database is connected. No real-time traffic, signal timing, toll prices, police reports, crash detection, dashcam capture, family live-location sharing, cloud sync, account system or AI legal answer engine is enabled yet. Ticket estimates must not be invented; the legal assistant currently provides cautious guidance and official-source links only.

Before production: select commercial map/routing/geocoding/traffic providers; add a secure backend, authentication, consent and encrypted family sharing; use authoritative state/local statute and fine datasets with update timestamps; add monitoring, rate limiting, privacy controls, retention/deletion, and safety testing. Do not interact with the screen while driving.

## Render
Runtime: Node. Build command: `npm install`. Start command: `npm start`. Health path: `/health`.
