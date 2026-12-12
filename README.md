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

## External AI and multi-AI collaboration (v0.2.0)
- Connect multiple OpenAI-compatible chat-completions endpoints, including AI aggregators and self-hosted gateways exposed over public HTTPS.
- Test provider connectivity before adding it to the in-memory provider list.
- Ask selected providers independently and compare their separate answers.
- Inspect public HTTPS AI websites and API documentation landing pages before configuring an API endpoint.
- AI provider management and usage require the `ROADGUARDIAN_ADMIN_TOKEN` header. API keys are kept in server memory only; they are not saved to browser storage or GitHub. Reconnect after a server restart.
- Required Render environment variable: `ROADGUARDIAN_ADMIN_TOKEN` (set a long, random secret before enabling the AI Hub). Optional Render environment variables: `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (default model: `openai/gpt-4o-mini`).

### API compatibility and safety
The first connector supports OpenAI-compatible `/chat/completions` APIs. Anthropic, Gemini and other native APIs need provider-specific adapters unless the gateway exposes an OpenAI-compatible endpoint. The website inspector only reads a public page; it does not download or execute code. Endpoints must use HTTPS, standard port 443 and public DNS addresses. Provider responses are independent and are not guaranteed to agree or be correct. Never use the AI interface while driving.

## Jackson offline road map prototype
An optional small Jackson-area road extract from the 2026-12-11 Geofabrik New Jersey extract (OpenStreetMap contributors, https://download.geofabrik.de/north-america/us/new-jersey.html) is displayed with bundled Leaflet. Download it with the button while online; it is saved in a separate browser cache and can be displayed without tile requests. It is a road-only experimental map, not full New Jersey coverage; it has no offline address search, routing, turn instructions, walking mode or driving mode. Existing routing and place search require internet. It must not be relied on for navigation. Open the installed app once online before testing offline. Browser storage may be evicted by iOS and separate Safari and Home Screen installations may not share storage. License: OpenStreetMap data © contributors, ODbL https://www.openstreetmap.org/copyright; Leaflet license in public/vendor/leaflet-LICENSE. The bounding rectangle is approximately 40.05–40.15 latitude, -74.39–-74.29 longitude, with complete intersecting roads, not municipal boundaries.

Turn on Offline map mode to view the saved map even with internet. When the browser reports the device is offline, the saved map is shown automatically and returns to online mode upon reconnection unless manually selected. Browser network detection can miss an internet outage when Wi-Fi remains connected; in that case use the toggle. The app must have been opened online at least once, and map downloaded on that same browser or installed app.

### Personal flight lookup (draft)
Set `ROADGUARDIAN_ADMIN_TOKEN` and `AERODATABOX_RAPIDAPI_KEY` in the server environment. Subscribe to AeroDataBox via RapidAPI. The free plan is noncommercial only; display AeroDataBox attribution. Flight lookup may return incomplete data and is not aviation navigation. No secret belongs in source code.
