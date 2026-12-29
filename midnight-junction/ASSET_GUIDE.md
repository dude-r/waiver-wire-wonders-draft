# Asset guide

All art and sound in this version is original and generated in code. The typeface is Barlow (SIL Open Font License), bundled from npm. There are no other third-party assets.

## Add a building in code

1. Write a function in `src/arch/buildings_*.ts` that takes a `Kit`. Units are metres, y is up, the front faces +z, the origin is the centre of the footprint. One cell is 4 m.
2. Add solids (`box`, `prism`, ...), windows, signs, lights, seats (`spots`) and staff (`crew`).
3. Append an entry to `BUILDINGS` in `src/data/catalog.ts`. Placement, thumbnails, economy, visitors and saves pick it up from there.

## Use a GLB

Put the file in `public/models/` and set `model: './models/name.glb'` on the catalog entry. Same units and orientation as above.

- Position, normal, base colour, roughness, metalness and emission are read. Emissive parts light up at night.
- Base-colour textures are baked into vertex colours, so fine detail needs enough vertices. Normal and roughness maps are ignored.
- Use `dress` on the entry to add lights, seats and signs on top.
- Keep `build` as well: it is the fallback when the file cannot be loaded.
- Aim for under 15,000 triangles a building and 2,500 a decoration.

GLB files are loaded separately, so a build that uses them is no longer a single file.
