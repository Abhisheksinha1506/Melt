# Melt Reborn 3D

A runnable, locally bundled WebGL 3D browser redevelopment of the timed first-person campaign discussed in this conversation. Cross fourteen historical and alien destinations, recover three key pods in each world, and defeat Eddie in Hyperspace before the one-hour campaign clock expires.

This is a new implementation with real mesh environments, animated 3D enemies, six weapon models, generated maps, and synthesized audio. The previous raycaster has been replaced by a perspective WebGL renderer with lighting, fog, walkable ramps, and elevation-aware shooting. It is **not a port of the original C++ engine or a reproduction of the original maps and models**. The original clone was no longer present in the workspace when implementation started. See [the specification](docs/REDEVELOPMENT.md) for evidence boundaries, design decisions, and differences.

![Melt Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/CSS)"]
        UI["package.json, main.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["boot, clearInput, focusGame, capture"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Three.js"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Run

Requires Node.js 18 or later and a modern browser supporting ES modules and WebGL2, with graphics acceleration enabled. No package installation or build step is needed. Three.js 0.180.0 is included locally under its MIT licence.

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

Classic controls are available in Settings: arrows move/turn, Z/X strafe, and Q/A look up/down. WASD movement is disabled in that preset. Touch devices display movement, turning, firing, interaction, weapon, map, and jump buttons; drag the game view to aim horizontally and vertically. The HUD pod buttons are tappable.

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

If browser storage is blocked, the campaign remains playable in memory, but closing the tab loses progress. Completion and death screens also save their state: reloading resumes the departure screen or preserves the consumed life and reconstitution requirement. Audio requires a user gesture, which the start buttons provide.

## Project layout

```text
index.html           Accessible UI structure and game canvas
styles.css           Base responsive interface
polish.css           Updated menus and HUD presentation
server.mjs           Local static HTTP server
src/config.js        Destinations, weapons, difficulty, defaults
src/world.js         Seeded generation, collision, visibility, navigation
src/game.js          Campaign, player, combat, AI, pickups, states
src/render3d.js      Perspective camera, rendering, effects and maps
src/environments.js  Mesh worlds, textures, landmarks and static geometry batching
src/models.js        Animated enemy, weapon, pod and portal models
src/render.js        Unused historical first-version renderer
vendor/three/        Pinned Three.js modules and licence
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

## Three dimensional edition

The main menu now includes a selectable fourteen-world atlas. The HUD adds a compass, objective direction and distance, and the aimed enemy's health. Graphics settings include Performance, Balanced and High; High enables dynamic shadows. Reduced motion and objective-marker settings are available. Mouse/keyboard and touch controls remain supported.

Enemy types are actual mesh characters with articulated movement. Weapons use six distinct mesh constructions. Shots account for camera pitch and elevation; projectiles can hit the ground or pass above a wall when their trajectory allows it. The final level is an open combat arena, and Eddie increases firing pressure and teleports faster below half health.

A deterministic campaign driver completed all fourteen worlds with normal enemy AI, damage, ammunition, pickups and abilities active. This is automated play, not a manual human balancing session. Run it with `npm run test:campaign`. See `docs/campaign-result.json` for the actual result.

## Important limitations

- The renderer is true 3D, while navigation and horizontal collision use a grid. Courtyard ramps have elevation, but there are no stacked floors, destructible terrain, climbing or unrestricted flight. Jumping moves the camera and body vertically and affects projectile hits; walls remain solid.
- The named destinations use different deterministic layouts, palettes, textures, mesh landmarks, enemy appearances, and difficulty values, rather than the original authored maps.
- Audio is newly synthesized. Original CD music, TrueMotion movies, publisher logos, therapy screens, original registry saves, and exact historical UI are not reproduced.
- Enemy protection is territorial; it does not reproduce the original arbitrary protectee relationship system. Ranged clearance uses visibility checks instead of spawning invisible test projectiles.
- Keys and a sequential campaign are explicit redevelopment rules. Exact historical unlocking and pod placement were not fully verified.
- Automated tests do not establish that every level has been completed manually or that campaign balance is final. Physical mobile devices and non-Chromium browsers need further testing.
- No rights to the original Melt name, characters, code, or assets are asserted. This project does not establish permission for public or commercial distribution under that identity.

No original code tree or database was modified. There are no runtime network dependencies, telemetry, accounts, or server-side game data. The only bundled third-party runtime is Three.js; see THIRD_PARTY_NOTICES.md.


## Input fix update

Game keys no longer activate focused HUD buttons as well as their intended action. F1–F12 default browser actions are blocked during play where supported; browser modifier shortcuts never consume game resources. Trackpad gestures are filtered rather than interpreted as repeated weapon changes. Mouse capture resets pending look input and filters sudden warp samples. Idle camera sway is disabled.

Keyboard settings and menu controls keep their normal behavior. Some operating-system shortcuts cannot be cancelled by a web page. Run the input policies with `node --test tests/controls.test.mjs` and optional browser regression with `node tests/browser-controls.mjs`.

## Additional Test Scripts (`package.json`)

| Command | Description |
| :--- | :--- |
| `npm run test:browser` | Run headless browser smoke tests (`tests/browser-smoke.mjs`) |
| `npm run test:3d` | Run 3D rendering verification (`tests/browser-3d.mjs`) |
| `npm run test:controls` | Run input/controls tests (`tests/browser-controls.mjs`) |
| `npm run test:campaign` | Run campaign driver tests (`tests/campaign-driver.mjs`) |
| `npm run check` | Run integrity check script (`tests/check.mjs`) |
