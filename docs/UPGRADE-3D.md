# Three dimensional redevelopment checklist

## Intended result

Upgrade the existing playable campaign into a true WebGL 3D game while preserving its fourteen destinations, one-hour clock, equipment, pods, reactive enemies, persistence, and end states. Replace the visual limitations rather than presenting the existing raycaster as 3D.

## Implementation requirements

- [x] Locally bundled and licensed 3D engine with no runtime CDN requests.
- [x] Perspective camera with actual pitch, vertical movement, depth testing, lighting and fog.
- [x] Mesh environments, enemy characters, pickups, rifts, projectiles and six weapon models.
- [x] Distinct environmental landmarks and materials for historical and alien destinations.
- [x] Three-dimensional aiming and projectile collision consistent with the visible camera.
- [x] Polished main menu, mission briefing, HUD, equipment display and result screens.
- [x] Preserved keyboard, mouse, touch and pause controls.
- [x] Navigation assistance, readable objectives and contextual feedback.
- [x] Saves, difficulty, settings, progression and replay verified after the upgrade.
- [x] A complete campaign traversal through actual movement and pickup updates.
- [x] Automated combat, lifecycle, 3D rendering and browser integration regressions.
- [x] Updated source archive, run instructions and candid remaining limitations.

## Assumptions and boundaries

The historical archive remains unavailable in the workspace. New mesh art and environments therefore replace the old procedural sprites; original level geometry and exact historical asset fidelity cannot be recovered from conversation text alone. Single-player browser deployment remains the platform. A full 3D renderer does not imply unrestricted flight, destructible terrain, multiplayer or a historical source port.

Existing saves must remain readable wherever their data is valid. New presentation settings must use conservative defaults. The old renderer and README are retained under docs/versions for reference. No original archive, database or unrelated project is changed.
