// Every tuning number and colour for Emberwood: Survive the Night, in one place.
// The playfield is a fixed 1280x720 logical clearing; the renderer scales it to the
// window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day, in seconds of play: day, dusk, night, dawn. */
export const DAY_LENGTH = 110;
export const PHASE = { DAY_END: 0.5, DUSK_END: 0.6, NIGHT_END: 0.9 };

/** Survive this many nights and dawn breaks on a win. */
export const NIGHTS_TO_WIN = 3;

export const PLAYER = {
  radius: 14,
  speed: 178,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrain: 0.45, // per second: a full belly lasts about three and a half minutes
  starveDamage: 2.5, // per second while hunger is empty
  swingRange: 62,
  swingArc: 1.9, // radians around the aim direction
  swingDamage: 34,
  swingCooldown: 0.45,
  hurtCooldown: 0.6, // brief invulnerability after a wolf bite
  gatherRange: 70,
  buildRange: 240, // how far from the player a build can be placed
};

/** What each thing in the clearing gives, and how many hits it takes. */
export const RESOURCE = {
  tree: { hits: 3, wood: 1, radius: 20 },
  rock: { hits: 3, stone: 1, radius: 18 },
  bush: { berries: 3, radius: 18, regrow: 40 },
};

export const FOOD = { berry: 24, meat: 32 };

/** Build recipes: what they cost and what they do. */
export const BUILD = {
  campfire: { wood: 5, stone: 3, radius: 26, fuel: 150, heal: 3, healRange: 110, light: 170, ward: 145 },
  shelter: { wood: 8, stone: 4, radius: 34, heal: 1.5, healRange: 70 },
  spikes: { wood: 3, stone: 0, radius: 20, hp: 24 },
};
export const FIRE_FUEL_PER_WOOD = 60;

/** Wolves: faster and more numerous as the nights pass. */
export const WOLF = {
  radius: 15,
  hp: 60,
  baseSpeed: 118,
  speedPerDay: 6,
  maxSpeed: 150,
  damage: 9,
  attackCooldown: 1.0,
  biteRange: 34,
  basePack: 2, // wolves at nightfall on night one
  packPerDay: 1,
  maxPack: 5,
  spawnEvery: 14,
  meat: 2,
};

export const BEST_KEY = 'emberwood-best-days';

export const COLORS = {
  grass: '#5d8a46',
  grassDark: '#4c7539',
  grassLight: '#6d9c52',
  dirt: '#8a6b46',
  wood: '#7a5230',
  woodLight: '#9c7040',
  stone: '#8d8d94',
  stoneDark: '#6e6e75',
  leaf: '#2f6b2a',
  leafLight: '#3f8a35',
  berry: '#c0392b',
  player: '#3e7d4e',
  playerDark: '#2c5a38',
  skin: '#e8b98a',
  wolf: '#7d7d88',
  wolfDark: '#5a5a64',
  fireCore: '#ffd23e',
  fireMid: '#ff8c1a',
  fireOuter: '#e2481f',
  night: '#0a1230',
  dusk: '#e2703a',
};
