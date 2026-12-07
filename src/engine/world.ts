// Chamber geometry shared by the simulation and its movement models.
import type { ChamberMarkerDef, ChamberPlatformDef } from '../types/game';
import { ChamberRegistry } from './registry';

export type PlatformDef = ChamberPlatformDef;
export type SpawnMarkerDef = ChamberMarkerDef;

export const DEFAULT_CHAMBER = ChamberRegistry.vestibule;
export const GROUND_Y = DEFAULT_CHAMBER.groundY;
export const WALL_LEFT_X = DEFAULT_CHAMBER.wallLeftX;
export const WALL_RIGHT_X = DEFAULT_CHAMBER.wallRightX;
export const PLATFORMS: PlatformDef[] = DEFAULT_CHAMBER.platforms.map((p) => ({ ...p }));
export const SPAWN_MARKERS: SpawnMarkerDef[] = DEFAULT_CHAMBER.spawnMarkers.map((m) => ({ ...m }));

export const PLAYER_HALF_W = 18;
export const ENEMY_HALF_W = 17;
