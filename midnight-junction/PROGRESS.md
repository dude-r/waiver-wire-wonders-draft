# Progress

## Phase 1: built

- Modes: career, sandbox, showcase, cinematic.
- World: Origin terminal with an animated portal, Neo Tokyo gateway with an activation sequence, 15 land parcels, elevated train that moves, stops and brings arrivals.
- Catalog: 11 businesses and 1 gateway, 22 decorations and plants, 3 kinds of paving, lawn, elevated walkways, stairs.
- Construction: place, rotate, move, store, demolish, upgrade, drag paths, buy land, undo, live validity and entrance feedback.
- Visitors: needs, tastes, groups, queues, routes over two levels, thoughts, regulars, follow camera.
- Economy, 14 milestones, levels, reputation, daily reports, six map overlays, journal.
- Day and night, six kinds of weather, wet reflections, lightning, cutaway of buildings that block a close view.
- Synthesised sound with six volume controls.
- Four save slots plus autosave, export and import, recovery, capped earnings while away.
- Mouse, keyboard and touch. Desktop, tablet, phone portrait and landscape.

## Checked

| | Result |
| --- | --- |
| Type check, production build | Clean, one 1.5 MB file |
| Unit tests | 13 of 13 |
| Interface tests on the production build | 85 of 85 (building, saves, panels, touch at 390x844, 844x390, 1024x768) |
| Screenshots | Reviewed at street, block and district zoom, in rain, storm, mist, dawn and clear night |

## Not verified

- **Frame rate on real hardware.** The build machine has no GPU. The 60 fps desktop and 30 fps mobile targets are unproven. Showcase load on High is about 170 to 250 draw calls and 1.2 to 1.6 million triangles a frame including shadows and reflections; Low is 0.5 to 0.8 million.
- **Physical phones and tablets.** Touch was tested through Chromium's emulation only, not Safari.
- **How it sounds.** The audio code runs without errors but nobody has listened to it yet.

## Known limits

- Transport routes cannot be built yet.
- Visitors in the crowd are stylised up close: simple faces and hands.
- When the camera is near, buildings in front of the focus dissolve with a visible dot pattern at the edge.
- Loading a save restores the number of visitors, not where each one stood.
- Interiors and signs are painted or procedural, so they repeat if you build many of the same shop.
