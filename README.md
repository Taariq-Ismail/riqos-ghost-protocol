# RIQOS / GHOST PROTOCOL

Independent, static browser survival FPS. Live target: https://riqos-ghost-protocol.pages.dev/ — portfolio entrance: https://riqos-world.pages.dev/world/ghost-protocol.

## Run

Node 24+, `npm ci`, `npm run dev`. Runtime assets are checked in. `npm run assets` regenerates the optimised CC0 models/textures and self-hosted MediaPipe models/WASM from primary sources. `npm run build` bundles the classic vision worker and builds `dist`. `npm run preview` serves the production build. `npm test` runs deterministic combat and landmark tests. `npm run test:browser` checks a running app (default port 5173; override `QA_URL`). Cloudflare deployment uses `npm run deploy` and the existing authenticated Wrangler account.

## Play

Deploy with keyboard for camera-free play. WASD/arrows move; mouse or IJKL aim; click/Space fire; R reloads; 1/2 equips; Q shields; C/Ctrl crouches; N toggles night optics; Esc pauses. Touch supports look dragging and movement/action buttons. Clear waves to receive health and ammunition. Personal best stays in localStorage and storage denial does not prevent play.

Tracking is explicit opt-in. Stand 2–3 m back, keep shoulders/hips/knees and a hand visible, then stand still for the three-second calibration. Hold a pointing hand (three fingers curled, thumb extended) for 450 ms to equip pistol; add a nearby supporting fist to equip rifle. Extend then curl the index for one shot. Rotate shoulders to turn, move your weapon hand to aim, alternate raised knees to move, lower hips to crouch. An open palm held 650 ms deploys a 3-second shield with a 14-second cooldown. Voice is separate opt-in: browser speech services may transmit microphone audio to their provider. Say “reload” or “night vision”.

## Structure

- `src/gestures.js`: pure confidence gates, calibration, geometric finger curls, dwell, hysteresis, pose controls and recovery.
- `src/vision.js`, `src/vision-worker.js`: local camera lifecycle, 320×240 transferable frames, bounded inference, worker ownership and explicit teardown. Runtime 0.10.32 is pinned. MediaPipe's WASM importScripts loader requires the classic worker produced by `scripts/build-vision.mjs`.
- `src/game.js`: deterministic wave simulation, bounded movement, static collisions, projectile segments, sentry AI, inventory, shields and state transitions.
- `src/world.js`, `src/models.js`, `src/render.js`: instanced forest with two canopy detail levels and distance culling, shared geometry, scanned PBR materials, authored outpost/weapons/robots/hands, rain, wind, layered mist and shader night vision.
- `src/audio.js`: local procedural rain, birds, thunder and positional sentry audio. No audio files or paid services.

The app has no backend and never sends camera data. No service worker caches camera frames. Cloudflare headers restrict connections to this origin and explicitly allow same-origin webcam/microphone access. No third-party runtime CDN. Speech recognition is implemented by the browser outside application fetch.

## Performance & limitations

Adaptive graphics starts Low (0.7× pixel ratio, reduced vegetation distance, shadows off), then can raise quality after measured headroom. Balanced/High enable dynamic shadows. Diagnostics in the field manual display actual rolling frame times, draw calls, triangles and inference duration. `?qa=1` provides read-only diagnostic snapshots for QA. This is not a benchmark claim for Intel graphics.

Full volumetric ray tracing, physical weapon simulations, authored skeletal human hand animation and AAA photorealism are outside this implementation. Fog is layered with distance fog; hands use articulated authored geometry. A normal browser and webcam with clear full-body framing are needed for physical validation. Automated fake-camera tests verify local model execution and permission/loss behaviour; synthetic landmarks verify gesture transitions, not recognition accuracy on real people. See `RELEASE.md` for the actual verification record.

Independent repository and Cloudflare Pages project. The RIQOS WORLD change is limited to one registry entry, bunker architecture, actual application thumbnail and integration verification. Motion Lab and EXOSKIN sources are untouched.
