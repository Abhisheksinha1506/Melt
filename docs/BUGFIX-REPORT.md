# Bug-fix report — 2026-10-18

Audit of every module in `src/`, the server, the tests and the configuration,
followed by targeted fixes. A copy of the project from before any change was
kept outside the repository, because this folder is not under version control.

## Scope notes

- **Multiplayer:** the game is single-player and local. No networking exists, so
  Phase 6 (desynchronisation, prediction, reconciliation) does not apply and
  nothing was added.
- **Skeletal animation and texture streaming:** enemies are procedural Three.js
  meshes animated by rotating limb groups, and textures are generated at load
  time. There are no rigs, imported clips or streamed assets that could T-pose
  or pop in. Asset checks in the browser suites pass (no missing HTTP assets, no
  shader errors).
- **Audio:** sounds are synthesised one-shot oscillators. No defect was found:
  every event name used by `game.js` exists in `AudioSystem.play`, and music
  only advances while the campaign is playing.

## Defects

| ID | Category | Severity | Status |
|---|---|---|---|
| AI-001 | AI / navigation | High | Verified fixed |
| AI-002 | AI / navigation | Medium | Verified fixed |
| AI-003 | AI / navigation | Medium | Verified fixed |
| GFX-001 | Rendering / floating geometry | Low | Fixed, partially verified |
| MNT-001 | Collision / maintainability | Low | Verified fixed |
| MNT-002 | Constants | Low | Verified fixed |
| UI-001 | UI / performance | Low | Fixed, partially verified |
| UI-002 | UI feedback | Low | Verified fixed |

### AI-001 — Patrolling enemies pin themselves against walls

- **Reproduction:** enter any world except Hyperspace and stay out of the
  enemies' sight. Watch the patrolling enemies.
- **Expected:** patrols wander between nearby reachable spots.
- **Actual:** a probe over all 14 worlds (60 s each) found **117 of 201 enemies**
  holding the same patrol goal for more than 15 s. They were pressed against a
  wall with their goal on the other side.
- **Root cause:** `updateEnemy` picked patrol goals from any open cell within 3
  tiles, then walked a straight line to it. A goal in the next corridor is
  behind a wall. The enemy never reached it, so a new goal was never chosen.
- **Fix (`src/game.js`):** goals are limited to cells at most 6 walking steps
  away, using a breadth-first distance field. Enemies follow that field cell by
  cell through `routeTo`. The fields are memoised per maze (`fieldTo`).
- **Tests:** 14 per-world tests check that no patrolling enemy stays still for
  3 s while it has an unreached goal. All 14 fail on the original code and pass
  after the fix.

### AI-002 — Protectors cannot return to territory around walls

- **Root cause:** a protector more than 4 tiles from home walked straight
  toward `home` and pinned itself on the first wall in the way.
- **Fix:** the protector now uses the same route-following as AI-001
  (`routeTo(e, e.home)`).
- **Test:** `protector returns home around a wall instead of pinning against it`
  fails on the original code and passes after the fix.

### AI-003 — Retreating enemies back into walls

- **Root cause:** an injured enemy with no visible health pod fled to a point
  2 units directly behind it. With a wall there, it stood still under fire.
- **Fix:** it now climbs the player's distance field (`fieldStep(..., true)`),
  so it flees along corridors. It keeps the old straight-line fallback when no
  field exists yet.
- **Test:** `retreating enemy without health pods escapes along open routes`
  fails on the original code and passes after the fix. The existing retreat
  test still passes.

The chase behaviour, which already followed the player's distance field, was
moved into the shared `fieldStep` helper without changing its result. A probe
of 97 alerted hunters across all worlds found no stalls.

### GFX-001 — Walls float above courtyard ramps

- **Root cause:** each wall box sat at the ground height of its cell centre. On
  the raised courtyard ramp, a cell corner can be lower than its centre, which
  left a visible gap under **76 walls** (up to 0.08 units).
- **Fix (`src/environments.js`):** each wall now extends down to its lowest
  floor corner. The top stays where it was, so the collision height is
  unchanged.
- **Verification:** the gap count was computed before the fix and the browser
  3D suite passes. No before/after screenshot comparison was made.

### MNT-001 — Collision wall heights duplicated the render heights

`wallHeight()` used a hard-coded copy of the per-theme heights that the
renderer reads from `THEMES[i].wall`. The values matched, but they would drift
on the next edit. It now reads `THEMES`. A test asserts the two match for every
world.

### MNT-002 — Hard-coded campaign length and arena size

`3600` in `game.finish` and `storage.load` now uses `CAMPAIGN_SECONDS`. Eddie's
teleport scan now uses `world.size` instead of a hard-coded `22`.

### UI-001 — Key seals rebuilt every HUD tick

The `#key-seals` HTML was reassigned every 80 ms. It now uses the existing
`stableHTML` helper, like the abilities and weapon belt, so the DOM only
changes when a key is collected. The browser suites pass, but the DOM churn was
not profiled.

### UI-002 — Misleading "No pod available" notice

`useAbility` reported "No shield pod available" when the player did have one
and the game was simply not in the playing state. It now returns silently
outside play.

## Reviewed, no change

- **Collision tunnelling:** `moveCircle` substeps at 0.12 units with a 0.19 to
  0.3 radius, and projectiles substep at 0.08 units. Existing tests cover large
  steps and wall impacts.
- **Resource cleanup:** `loadWorld` disposes the previous scene's geometries,
  materials, textures and shadow maps. Projectile and effect meshes are
  disposed when removed.
- **Save corruption:** `Storage.load` validates every field. The existing tests
  cover corrupt, incompatible and damaged saves.
- **Missile self-damage** is a flat 18 within 1.2 units. This is documented
  design ("close-range self-damage"), so it was left as is.

## Test results (this session)

| Command | Result |
|---|---|
| `npm test` | 76 pass, 0 fail (59 existing and 17 new) |
| `npm run check` | PASS |
| `npm run test:campaign` | Victory, 3 lives, 510 simulated seconds (previously 545) |
| `node tests/browser-smoke.mjs` | All PASS, including no JS errors and no missing assets |
| `node tests/browser-3d.mjs` | All PASS, including no WebGL shader errors |
| `node tests/browser-controls.mjs` | All PASS |

The browser suites ran in Playwright Chromium on macOS. They regenerate
`docs/screenshots*/` and `docs/*-results.json`.

## Not tested / remaining risks

- No memory profiling across long sessions. Disposal was reviewed in code only.
- Firefox, Safari and physical touch devices were not tested.
- No manual human playthrough was done. Campaign balance is checked only by the
  automated driver.
- Possible edge case, not reproduced: in browsers that deliver the Escape
  `keydown` after pointer lock is released, a single Escape press could pause
  and then immediately resume.
