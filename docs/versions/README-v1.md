# Melt Reborn

A runnable, dependency-free browser redevelopment of the timed first-person campaign discussed in this conversation. Cross fourteen historical and alien destinations, recover three key pods in each world, and defeat Eddie in Hyperspace before the one-hour campaign clock expires.

This is a new implementation with generated maps, original procedural artwork, and synthesized audio. It is **not a port of the original C++ engine or a reproduction of the original maps and models**. The original clone was no longer present in the workspace when implementation started. See [the specification](docs/REDEVELOPMENT.md) for evidence boundaries, design decisions, and differences.

## Run

Requires Node.js 18 or later and a modern browser supporting ES modules and Canvas 2D. No package installation or build step is needed.

```sh
cd melt-reborn
node server.mjs
```

Open **http://127.0.0.1:4173**. Select **Begin new expedition**, read the briefing, and select **Enter the fracture**. Click the game view for mouse capture. Arrow keys work when pointer lock is unavailable.

Alternatively, serve this folder with any static HTTP server. Opening `index.html` directly with `file://` is not supported because browser module security rules vary. The game makes no external asset or API requests.

To choose another port on macOS or Linux:

```sh
PORT=4200 node server.mjs
```

On Windows PowerShell:

```powershell
$env:PORT=4200
node server.mjs
```

## Play

1. Find the cyan **map pod** near your arrival point. Press M to inspect the world.
2. Recover the amber, jade, and azure key pods. All keys and the exit are reachable.
3. Find the violet rift and press E nearby to travel to the next destination.
4. Collect health, ammunition, special pods, and weapon unlocks as you explore.
5. Defeat Eddie in the fourteenth world. Key collection in Hyperspace is optional; defeating Eddie is the final objective.

The expedition starts with **60 minutes and three lives**. Death costs a life and 30 seconds, resets the current world and its keys, and retains your equipment and campaign score. Pause menus, death screens, and completion screens stop the clock. The map does not. Equipment carries between worlds; entering a world restores 25 health and a minimum ammunition reserve.

## Controls

| Action | Default control |
|---|---|
| Move | W A S D or arrow up/down |
| Aim and turn | Mouse or arrow left/right |
| Strafe | A / D or Z / X |
| Fire | Left mouse or Space |
| Select weapon | 1–6 |
| Cycle weapon | Enter or mouse wheel |
| Sprint | Shift |
| Jump | Right Alt or J |
| Enter rift | E |
| Full map after collecting map pod | M |
| Toggle radar | Tab |
| Pause or resume | P or Escape |
| Force field | F |
| Time freeze | T |
| Smart bomb | G |
| Life force healing | V |

Classic controls are available in Settings: arrows move/turn, Z/X strafe, and Q/A look up/down. WASD movement is disabled in that preset. Touch devices display movement, turning, firing, interaction, weapon, and map buttons; the HUD pod buttons are tappable.

## Equipment

| Weapon | Behavior |
|---|---|
| Rail gun | Instant single-target shot |
| Plasma caster | Fast projectile |
| Missile launcher | Explosive projectile with close-range self-damage |
| Super rail gun | Pierces aligned enemies; first unlock in Stonehenge |
| Guided missiles | Curves toward a visible target; first unlock on Moon Surface |
| Tractor beam | Short-range damage, enemy pull, and minor healing |

Force field reduces incoming damage for 15 seconds. Time freeze stops enemy actions for 8 seconds, but existing projectiles and the campaign clock continue. Smart bombs damage nearby enemies. Life force restores full health.

## Saves and settings

Progress saves on entry to a world, approximately every eight seconds during play, on pause, and when leaving the page. The pause menu also has an explicit save button. **Continue expedition** restores the latest valid snapshot, including collected items and enemy health. Settings and the eight best expedition results persist in this browser's local storage. Different browser profiles and different server ports have separate storage.

If browser storage is blocked, the campaign remains playable in memory, but closing the tab loses progress. If you reload a completion screen before travelling, the last in-world snapshot is restored. Audio requires a user gesture, which the start buttons provide.

## Project layout

```text
index.html           Accessible UI structure and game canvas
styles.css           Responsive interface and HUD
server.mjs           Local static HTTP server
src/config.js        Destinations, weapons, difficulty, defaults
src/world.js         Seeded generation, collision, visibility, navigation
src/game.js          Campaign, player, combat, AI, pickups, states
src/render.js        Raycaster, procedural textures, sprites, weapon and maps
src/audio.js         Web Audio synthesis and ambient score
src/storage.js       Save validation, settings and local records
src/ui.js            Screens, settings, HUD and navigation
src/main.js          Fixed-step loop, keyboard, mouse and touch input
tests/               Automated logic, structure and browser checks
docs/                Requirements, design, differences and verification
```

## Test

```sh
npm test
npm run check
```

The first command exercises game rules without a browser. The second checks module syntax, unique page IDs, and static DOM references. They require no third-party dependencies.

The optional browser test requires Playwright and a compatible installed Chromium. Start the server first. Set `PLAYWRIGHT_MODULE` to your Playwright installation if it is not in the environment's bundled location. Set `BROWSER_EXECUTABLE` if Chromium is installed at a different path:

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright BROWSER_EXECUTABLE=/absolute/path/to/chromium node tests/browser-smoke.mjs
```

See [verification results](docs/TESTING.md) for checks actually performed and their limits.

## Important limitations

- The renderer is a 2.5D raycaster: no stacked floors, sloped 3D geometry, or original mesh animations. Jumping changes camera height and avoids low attacks; it does not allow jumping over walls.
- The named destinations use different deterministic layouts, palettes, textures, enemy appearances, and difficulty values, rather than the original authored maps.
- Audio is newly synthesized. Original CD music, TrueMotion movies, publisher logos, therapy screens, original registry saves, and exact historical UI are not reproduced.
- Enemy protection is territorial; it does not reproduce the original arbitrary protectee relationship system. Ranged clearance uses visibility checks instead of spawning invisible test projectiles.
- Keys and a sequential campaign are explicit redevelopment rules. Exact historical unlocking and pod placement were not fully verified.
- Automated tests do not establish that every level has been completed manually or that campaign balance is final. Physical mobile devices and non-Chromium browsers need further testing.
- No rights to the original Melt name, characters, code, or assets are asserted. This project does not establish permission for public or commercial distribution under that identity.

No original code tree or database was modified. There are no external runtime dependencies, telemetry, accounts, or server-side game data.
