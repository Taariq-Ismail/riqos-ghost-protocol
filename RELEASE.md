# Verification — 4 December 2026

Game: https://riqos-ghost-protocol.pages.dev/  
World entrance: https://riqos-world.pages.dev/world/ghost-protocol  
Source: https://github.com/Taariq-Ismail/riqos-ghost-protocol

## Verified

- Production build succeeds. Vite reports its standard warning about the 713 KB uncompressed Three.js application chunk (approximately 186 KB gzip). Runtime dependencies have no reported npm audit vulnerabilities.
- All **20 Node tests** pass: geometric finger states, confidence rejection, calibration at normal and reduced inference rates, calibrated neutral aim, shoulder smoothing, curl hysteresis, rifle dwell, shield cooldown, tracking-loss recovery, alternating knees, crouch, projectiles, wall collisions, ammo/reload, waves, game over/restart and compressed scan transforms.
- **10 production browser checks** pass on Chromium: explicit permission access, keyboard deployment, wave spawn, movement, firing, timed reload, stance, weapon selection, shields, shader night vision, pause, graphics settings, real hand/pose model execution on synthetic video, cancellation, 320/390/1440px layouts, touch firing and denied-camera recovery into keyboard play. Zero recorded console errors or missing resources. The final permission case was rerun separately after correcting the error handler for Chromium's `NotSupportedError` response to a denied camera.
- **7 gesture integration checks** pass with synthetic MediaPipe-shaped packets: full calibration/deployment, deliberate firing, held-curl prevention, loss freeze, safe recovery, rifle, shield and crouch. GL draw calls are stubbed in this suite to isolate control wiring from software rendering. Real rendering and real inference are tested separately above.
- **4 lifecycle checks** pass for explicit voice opt-in and command routing with mocked speech results, withdrawing consent, actual sentry/projectile-driven game over, personal-best persistence and immediate restart. This suite stubs GL drawing and advances simulation frames faster only for the game-over phase. It does not establish physical speech recognition or rendering performance.
- Cloudflare serves the application, worker, WASM and model files successfully. Same-origin and local blob resources are allowed by CSP; no remote camera upload endpoint exists. Normal arrival and keyboard play do not request a camera. Optional voice requires consent and a separate activation.
- RIQOS WORLD's build, syntax checks and **11 Node tests** pass. Its full browser suite passes for all 16 destinations, 30 responsive layouts and seven accessibility scans, with zero recorded violations/errors/missing resources. The city records 104 draw calls, within its existing 110-call limit.
- The **live portfolio entrance** opens the live independent game at 1440px and 390px. The semantic project page, canonical URL and real 1440×1000 thumbnail load correctly. Motion Lab and EXOSKIN remain HTTP 200 and their source projects are untouched.

Machine-readable evidence is in `verification/`. Reproduction scripts are in `scripts/`. Reports identify controlled inputs rather than presenting them as physical tracking evidence.

## Performance evidence and limits

The available Chromium renderer is **ANGLE / SwiftShader (software Vulkan)**. One live-game sample at a 640×480 CSS viewport, Low quality and 0.7× rendering recorded **4 FPS, 82 draws and 147,711 triangles**. This is slow software rendering; it is not evidence of smooth integrated Intel performance. No Intel device FPS target is claimed.

An observed warmed-up real MediaPipe hand-plus-pose inference sample on synthetic camera input was **102 ms**. An isolated five-frame 320×240 check recorded approximately 656, 128, 107, 94 and 99 ms, including first-frame warm-up. These are development observations, not a physical tracking accuracy benchmark.

**Not verified:** full-body tracking on a real person, physical webcam permission prompts, actual microphone speech recognition, spatial audio perception, real Intel GPU performance or mobile-device performance. Browser-controlled permissions and generated video exercise the permission/error and inference paths. Physical tests remain required.

**Visual scope:** scanned CC0 textures, compressed scanned rocks/ferns and authored instanced pine canopy, bunker, hands, weapons and sentries. Wind, rain, distance fog and layered ground mist are implemented. The scene does not reach the requested AAA photorealism target; the mist is an efficient approximation rather than a full volumetric renderer. The hands use articulated authored geometry, not a captured skeletal hand asset.
