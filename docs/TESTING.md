# Verification results

Run date: 18 October 2026. See the executable tests for exact assertions. Results below distinguish simulation checks from direct browser interactions.

## Automated game logic

**50 tests passed, zero failures** using Node.js 24.19.0 on macOS.

- Each of the fourteen destinations generated deterministically with reachable keys, pickups, enemy spawn locations and exit.
- One-hour campaign, three lives, starting equipment and initial save were initialized.
- Collision prevented wall penetration, including a large movement request. Diagonal movement was normalized.
- Pause stopped time, while resume restarted it.
- Map access required the map pod.
- Keys gated the rift and completion; travelling reset local keys and retained progression.
- All fourteen campaign transitions and Eddie's defeat reached victory and recorded the result.
- All six weapons consumed ammunition and generated their expected attacks; cooldown and empty-weapon behavior were enforced.
- Super rail pierced two aligned enemies; walls blocked rail shots.
- Plasma hit a target; guided missiles turned toward their target.
- Missiles impacting a wall damaged a nearby enemy on the visible side of the wall.
- Shield, time freeze, smart bomb, healing, ammunition and weapon pickups applied real effects.
- Death consumed a life; respawn consumed thirty seconds and restored health. Last-life loss and timer expiry produced game over.
- Save/load restored inventory, enemy damage, score, time and difficulty.
- Corrupt, incompatible and blocked storage were handled without stopping the game.
- Wounded enemies retreated, visible targets triggered combat and Eddie teleported to an open location.
- Jumping returned the player to ground height.
- A navigation driver physically traversed every world's keys and rift through the normal movement, collision and pickup update paths. Enemies were removed for this isolated navigation test; it does not establish combat balance.

Command: `node --test tests/game.test.mjs` or `npm test`.

Additional version 2 tests verify vertical hitscan aiming, downward projectile impacts, clearance above walls, continuous ramp elevation, completion-screen persistence, death-screen persistence, safe rejection of malformed exploration and enemy data, and Eddie's second-phase three-projectile volley.

## Complete simulated campaign

The deterministic player in `tests/campaign-driver.mjs` completed all fourteen destinations and defeated Eddie on Normal difficulty. It uses the normal movement, collision, target aiming, weapon selection, ammunition consumption, damage, AI, pickups, abilities, death and rift systems. It does not inject keys, health, ammunition, invulnerability or boss damage. Persistence writes are stubbed for test speed; save fidelity is verified separately.

The recorded run finished in **545 simulated active seconds**, defeated **127 enemies**, and retained **three lives**. It received damage and used legitimate resources. A perfect-information driver is more effective than a human player; these results establish campaign reachability and combat integration, not final human difficulty balance. Exact transitions and results are in `campaign-result.json`.

Command: `npm run test:campaign`.

## Static structure

All twelve source modules passed JavaScript syntax checks. Page IDs were unique. Static DOM element references from the UI and input controller resolved to existing markup.

Command: `node tests/check.mjs` or `npm run check`.

## Browser integration

Automated Chromium checks cover launch; live settings changes; manual; movement and turning keys; firing; direct weapon selection and cycling; map; force field; pause and timer freeze; navigator; save menu; reload; settings persistence; continuation; key-gated completion; next world; death and respawn; boss bar; victory; timeout; records; responsive menus; touch controls; and browser errors and missing HTTP assets.

The gameplay browser suite passed **36 assertions** in its latest successful run. The browser run writes its actual successful assertion names and timestamp into `browser-results.json`. This generated record is the authoritative count for the latest successful browser run.

Viewport checks include 390, 768 and 1440 pixel menu widths, a 1440 by 900 desktop play view, and an emulated 844 by 390 touch view. The touch test checks weapon cycling, a tappable force-field pod, separation between movement controls and the vital HUD, drag-based horizontal and vertical aiming, and actual player elevation after a jump.

Some test scenarios use the explicitly enabled `?test=1` handle to collect keys, place the player near the rift, apply lethal damage, load Hyperspace, defeat Eddie or expire time. These verify integration of those states and screens; they do not represent unaided playthroughs. Movement, turning, firing, menu interaction and touch weapon selection use browser input.

## Three dimensional rendering checks

The 3D browser suite passed **29 assertions** in its latest successful run. `tests/browser-3d.mjs` verifies that the engine has a real WebGL2 context and perspective camera. All fourteen worlds are selected through the atlas and checked for mesh geometry, absence of billboard sprites, live graphics context and graphics errors. It verifies six mesh weapon models, camera pitch, aimed fire against a mesh enemy, the target HUD, High-quality shadow mapping, Performance resolution, the open final arena and the ending screen.

The last successful assertion list, per-world geometry measurements and errors are recorded in `browser-3d-results.json`. The geometry measurements are diagnostics, not a claim about human-perceived frame rate on every device. Visual review covers the new menu, gameplay, enemy encounter, atlas, settings, final arena, ending and responsive menu captures.

## Defects found and corrected

1. Rapid Space taps could occur between simulation frames without firing. Key-down now initiates a shot immediately, while held input continues through the fixed-step loop.
2. HUD buttons were being replaced on every UI refresh. Button markup now changes only when its state changes, stabilizing click and touch targets.
3. Missile impacts could be evaluated from inside a wall, incorrectly blocking explosion damage. Impacts now retain the last free projectile position.
4. Browser button names included a decorative arrow. Explicit accessible names and hidden decorative glyphs make controls clearer for assistive technology and automation.
5. Touch controls overlapped the health display in short landscape layouts. Touch HUD spacing was revised and overlap is checked automatically.
6. Hyperspace displayed the ordinary three-key arrival instruction. It now gives the boss objective.
7. Navigation fields could briefly carry over between worlds. They now reset on level entry.
8. The structure checker initially mishandled spaces in filesystem paths. It now converts file URLs using the standard path utility.

9. Looking vertically originally changed the picture without changing hit logic. Shots and projectiles now use elevation and camera pitch.
10. Completion and death screens originally restored an older in-world snapshot. They now persist and reload their actual state.
11. Immobile scenery generated unnecessary draw calls. It is now batched by material, with instancing for walls and disposal on world transitions.
12. Touch controls lacked vertical look and jumping. Drag aiming and a dedicated jump control are implemented.
13. A damage vignette had a visible tint at zero damage. Blur and spread now both reach zero when inactive.

## Remaining verification limits

- No full manual campaign playthrough or independent difficulty-balancing session has been completed.
- Chromium touch emulation is not a physical mobile-device test.
- Safari, Firefox, gamepad input, assistive-technology workflows and very low-end hardware have not been verified.
- Synthesized audio code runs through browser user gestures; no listening-based audio quality assessment is claimed.
- Mouse pointer lock may be rejected by embedded or headless browsers. Arrow turning is functional; a rejected request displays capture guidance.
- Historical fidelity cannot be established without the original maps and a reference gameplay run.
- The browser game is served locally. No public hosting or production deployment was performed.


## Input regression update

The keyboard controller now owns mapped game keys at the capture phase while playing, preventing Enter and Space from also clicking focused HUD buttons. Function keys F1 through F12 are suppressed during play where the browser permits cancellation. Modifier shortcuts do not also execute gameplay actions. Menus and settings retain normal keyboard behavior.

Mouse deltas are buffered once per frame, bounded, and cleared on capture and state changes; implausible warp samples are discarded. Trackpad navigation, tiny wheel deltas and pinch gestures do not change weapons. The stationary camera no longer has idle sway, and field-of-view projection matrices update only when the setting changes. Pause clears held movement and cannot repeat-toggle.

Nine input-policy tests pass alongside the fifty existing game tests. The focused browser assertions and timestamp are in controls-results.json. These include deliberate HUD focus, Enter and Space default actions, modifier events, function-key cancellation, trackpad events, pause repeat and stationary camera stability. Pointer-lock warp and normal-motion samples are simulated to verify the event path; physical mouse hardware and operating-system-reserved shortcuts are not controlled by these tests.

Latest focused input browser run: **13 assertions passed**, zero JavaScript errors.
