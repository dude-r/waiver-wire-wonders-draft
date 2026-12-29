/** World metrics. One cell is a 4 m square; one parcel is 16 x 16 cells. */
export const CELL = 4;
export const GRID_W = 80;
export const GRID_H = 48;
export const CELLS = GRID_W * GRID_H;
export const PARCEL = 16;
export const PARCELS_X = GRID_W / PARCEL;
export const PARCELS_Z = GRID_H / PARCEL;
export const WORLD_W = GRID_W * CELL;
export const WORLD_H = GRID_H * CELL;
/** Height of the elevated pedestrian level in metres. */
export const DECK_Y = 5.2;
/** Fixed simulation step in seconds. */
export const SIM_DT = 0.1;

/** The Origin terminal sits on the north edge; its forecourt is permanent paving. */
export const GATE_X = 160;
export const GATE_PORTAL_Z = -19;
export const GATE_FLOOR_Y = 1.6;
export const FORECOURT = { x0: 36, x1: 43, z0: 0, z1: 1 };

/** Two-cell easement under the elevated railway. Paths may cross it; buildings may not. */
export const RAIL_X0 = 50;
export const RAIL_X1 = 51;
export const RAIL_CENTER = (RAIL_X0 + 1) * CELL;
export const RAIL_Y = 12.5;
/** Rail pillars land on these rows of the easement. */
export const RAIL_PILLAR_ROWS = [2, 8, 14, 20, 26, 32, 38, 44];

export const cellIndex = (x: number, z: number): number => z * GRID_W + x;
export const inGrid = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < GRID_W && z < GRID_H;
