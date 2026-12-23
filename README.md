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

## Private owner-approved access (December 2026)
- The app requires an authenticated session before the dashboard and application APIs are available. The public health endpoint and sign-in assets remain available.
- There is no public registration. The owner signs in using the existing `ROADGUARDIAN_ADMIN_TOKEN`, then opens `/access-admin.html` to create approved member accounts.
- Members sign in using the email and temporary password supplied by the owner. Passwords are stored as salted scrypt hashes; raw passwords are not stored.
- Accounts are restricted to the first approved browser/device and one active session. A later login on another device is rejected until the owner resets the device binding. Logging out preserves the device binding.
- The owner can disable or re-enable an account, revoke its active session, reset its device binding, set an expiration date when creating it, and review recent account events.
- Users can enable time-based one-time-password (TOTP) two-factor authentication from `/account-security.html` using an authenticator app. The login form accepts the six-digit code.
- Sessions use HttpOnly, Secure, SameSite cookies, a 30-day absolute lifetime and a 12-hour inactivity limit. Session tokens are hashed in PostgreSQL.
- The service worker no longer caches HTML navigation pages for offline access, avoiding a cached private dashboard bypass.
- Existing AI provider credential management remains owner-only; authenticated members can use the app's member-facing functions.
- Keep `ROADGUARDIAN_ADMIN_TOKEN` private. The owner token is the bootstrap credential and must never be shared with members. The owner email defaults to `owner@roadguardian.local`; set `ROADGUARDIAN_OWNER_EMAIL` in Render if you want a different owner identity. Do not add secrets to GitHub.

### First-time owner setup
1. Open the Render app URL. It should redirect to `/login.html`.
2. Use the Owner sign-in box and enter the current `ROADGUARDIAN_ADMIN_TOKEN` from Render. Owner bootstrap sign-in uses that token; member accounts can enable TOTP from Account Security.
3. Open `/access-admin.html`, create each approved person's account, and share the temporary password privately.
4. Have each approved person sign in on the device they will keep using, then open `/account-security.html` to enable an authenticator.
5. To revoke a person immediately, disable their account or revoke their session from Access Manager.

This is application-level access control, not DRM: it blocks unapproved accounts and ordinary credential sharing, but cannot prevent an authorized user from photographing, recording, or copying information displayed on an approved device. Use a separate account per person and do not share the owner token.
