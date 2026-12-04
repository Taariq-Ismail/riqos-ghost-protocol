# Tracking reliability update — 4 December 2026

This update addresses the repeated lockout reported during physical play. The previous control path required visible knees for shooting and reset a 600 ms recovery timer whenever packets were more than 300 ms apart. It also treated left/right handedness confidence as hand-presence confidence.

- One-hand calibration now takes two seconds and supports seated framing. Torso and legs are optional for aiming, firing and shielding; missing joints disable only their own movement controls. The camera preview is visible inside calibration.
- Hand tracking runs on every 480×360 frame; pose inference runs every third frame. The loop no longer adds a delay proportional to the previous inference cost.
- Slow, steady input adapts its freshness window instead of repeatedly re-entering recovery. Explicit hand loss immediately neutralises actions; the compact warning waits for sustained loss. Aiming resumes on the first valid hand packet, and firing requires deliberate re-extension after loss. Captured frames older than 1.5 seconds are rejected.
- Weapon-hand identity is maintained across detection order changes. Brief support-hand loss does not change rifles mid-trigger. A relaxed thumb, two folded outer fingers and a milder index bend are accepted, with an explicit ARMED / CURL INDEX cue.
- **32 automated tests pass**, including no-body firing, knee occlusion, uncertain handedness, 400–600 ms cadence, stale frames, hand loss and deliberate trigger rearming.
- The targeted browser regression passed with **actual WebGL drawing enabled** and synthetic landmark packets delayed 450 ms. It verified hands-only calibration, multiple rounds fired, hidden knees, safe loss/recovery, rifle, shield and crouch. This is controlled-input evidence, not a claim of physical webcam accuracy.
- A real MediaPipe worker check on six blank 480×360 images confirmed hand inference on every frame and pose on frames 1 and 4. After warm-up, observed hand-only calls across local and live checks were approximately 26–45 ms on this test environment. This is not a physical tracking benchmark.

Targeted update evidence is stored in `verification/tracking-update.json`. The original release measurements below are historical and do not establish the accuracy or performance of this revised tracking pipeline on the user's webcam.

# Initial release verification — 4 December 2026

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
