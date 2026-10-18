# Changes in the three dimensional edition

## Rendering

- Replaced the active raycaster with locally bundled Three.js and WebGL2.
- Added perspective pitch, real elevation, depth-tested meshes, lighting, fog, sky and terrain ramps.
- Added articulated mesh enemies, six weapon models, floating pods, a shader portal and projectile meshes.
- Added muzzle flashes, transient shot and tractor beams, impact fragments, explosions and teleport particles.
- Added destination-specific materials, trees, crystal spires, standing stones, pyramids, ship structures, a lunar outpost and alien transit architecture.
- Batched static scenery, instanced walls, capped render resolution and disposed world resources on transitions.
- Added Performance, Balanced and High graphics modes; High enables dynamic shadows.

## Gameplay and persistence

- Vertical camera aim now changes hit detection. Projectiles have elevation and collide with floor and wall height.
- Enlarged arrival courtyards for orientation and converted Hyperspace into an open boss arena with cover pillars.
- Eddie increases firing and teleport pressure below half health and fires spread volleys.
- Completion saves resume at departure; death saves preserve the life consumed and reconstitution requirement.
- Strengthened save validation and safely ignored malformed result records.
- Added touch drag aiming and a jump button.
- Audio volume now controls active sounds through a master gain node.

## Interface

- Reworked menu layout, typography, spacing and contrast around the live 3D backdrop.
- Added a working fourteen-world preview atlas with destination context and landmark descriptions.
- Added compass, optional objective direction and distance, and targeted enemy name and health.
- Refined the HUD, equipment controls, map, settings and result screens.
- Moved mouse-capture guidance away from the centre of combat and fixed inactive damage tint.
- Retained keyboard and touch access, with a narrow-screen atlas entry.

## Verification

- Fifty logic tests cover the campaign and new 3D rules.
- Browser suites exercise gameplay, saves, touch controls, all fourteen mesh scenes, shaders, quality modes and endings.
- A deterministic simulated player completed the campaign with normal AI, damage and resources active.
- The source is formatted and documented. The old renderer and earlier documentation remain available for reference.

## Scope

This is a complete start-to-ending local single-player campaign with a true 3D renderer. Its environments and art are newly authored procedural content. Exact historical maps, models, soundtrack, videos and original design fidelity are not claimed. Independent human balancing, physical-device testing and non-Chromium verification remain separate release checks.


## Input hotfix 2 0 1

Game key handling now runs at the capture phase and suppresses duplicate native button actions. Focus returns to the canvas after HUD use and resume. Modifier shortcuts are isolated, function-key defaults are suppressed during play, and repeated pause keys cannot oscillate state. Trackpad and pinch gestures no longer cycle weapons. Mouse deltas are buffered and bounded, pointer-lock warp samples are ignored, stale deltas are cleared, and the camera stays still at rest.

The input update adds nine policy tests and a targeted browser regression, including trusted browser key presses for F1, F3, F5 and F12. See controls-results.json for the latest actual results.
