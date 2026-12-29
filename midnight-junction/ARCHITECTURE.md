# Architecture

TypeScript, Three.js (WebGL 2), Vite. The simulation has no knowledge of rendering, so it runs headless in tests.

```
src/core     constants, seeded random, typed events
src/data     every building, decoration, dimension and line of thought
src/world    grid, placement rules, two-level navigation (street and walkway)
src/sim      clock, weather, economy, visitors, events, progression, game facade
src/arch     procedural model kit, buildings, decor, scenery, GLB import
src/render   engine, materials, light field, reflections, crowd, atmosphere, camera
src/audio    synthesised sound
src/save     versioned saves, checksum, backup, migration
src/app      tools, input, overlays, cinematic shots, mode switching
src/ui       HUD, catalog, inspector, panels, menu
```

**Simulation.** Fixed 0.1 s step with interpolation when drawing. Paths use shared flow fields, one per destination, rebuilt when the map changes. In a Node run the 400-visitor showcase averaged about 0.75 ms a step.

**Lighting.** Hundreds of lamps and signs would be too many real lights. They are drawn into a small top-down atlas that stores light by height, and every surface samples it. One moon or sun casts shadows.

**One material.** All structures share a patched standard material reading a texture array, so each model is one instanced draw. Rain wetness, puddles and grime are computed there.

**Interiors.** Windows trace a virtual room behind the glass instead of holding geometry.

**Streets.** A mirrored low-resolution pass, blurred by surface roughness and broken up by puddles.

**Scaling.** Each placed object is culled on its own. The crowd is one draw call and switches to a lighter figure at distance. Four quality tiers; Auto starts from the device type and steps resolution, then tier, down if frames are slow.

**Saves.** Local storage slots with a checksum. The previous good copy is kept and used if the newest is damaged. Structures that no longer fit are skipped and reported. If storage is blocked, the game says so and export still works.
