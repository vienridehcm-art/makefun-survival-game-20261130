// The clearing and everything in it: the survivor, the trees, rocks and berry bushes,
// the campfires, shelter and spikes they build, and the wolves that come at night.
// One fixed step advances the day, hunger, gathering, building and the hunt. The
// renderer only ever reads this state; it never changes it.

import { BUILD, COLORS, DAY_LENGTH, FIELD, FIRE_FUEL_PER_WOOD, FOOD, NIGHTS_TO_WIN, PHASE, PLAYER, RESOURCE, STEP, WOLF } from './config.js';
import { angleDiff, createRandom } from './random.js';

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_BUILD = 4;
export const EVENT_HIT = 8;
export const EVENT_WOLF_DIE = 16;
export const EVENT_HURT = 32;
export const EVENT_EAT = 64;
export const EVENT_DAY = 128;
export const EVENT_NIGHT = 256;
export const EVENT_OVER = 512;
export const EVENT_WIN = 1024;
export const EVENT_SWING = 2048;
export const EVENT_FIRE = 4096;
export const EVENT_GROWL = 8192;

const TAU = Math.PI * 2;

function phaseOf(time) {
  if (time < PHASE.DAY_END) return 'day';
  if (time < PHASE.DUSK_END) return 'dusk';
  if (time < PHASE.NIGHT_END) return 'night';
  return 'dawn';
}

/** How dark the world is, 0 by day and about 0.62 at the dead of night. */
export function darknessOf(time) {
  if (time < PHASE.DAY_END) return 0;
  if (time < PHASE.DUSK_END) return ((time - PHASE.DAY_END) / (PHASE.DUSK_END - PHASE.DAY_END)) * 0.55;
  if (time < PHASE.NIGHT_END) return 0.62;
  return 0.62 * (1 - (time - PHASE.NIGHT_END) / (1 - PHASE.NIGHT_END));
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWorld(random) {
  const state = {
    day: 1,
    time: 0.06, // a fresh morning, the sun already up
    phase: 'day',
    elapsed: 0,
    player: { x: 640, y: 380, dir: -Math.PI / 2, hp: 100, hunger: 100, swingT: 0, swingCd: 0, hurtT: 0, chopCd: 0 },
    inv: { wood: 0, stone: 0, berry: 0, meat: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    decor: [],
    fires: [],
    shelters: [],
    spikes: [],
    wolves: [],
    particles: [],
    floaters: [],
    kills: 0,
    gathered: 0,
    built: 0,
    over: false,
    victory: false,
    continued: false,
    message: '',
    messageT: 0,
    spawnT: 0,
    nightTarget: 0,
    nightSpawned: 0,
  };

  function scatter(count, minPlayerDist, minGap, list) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 60) {
      guard += 1;
      const x = 60 + random() * (FIELD.width - 120);
      const y = 90 + random() * (FIELD.height - 150);
      if (dist(x, y, state.player.x, state.player.y) < minPlayerDist) continue;
      let ok = true;
      for (const other of list) {
        if (dist(x, y, other.x, other.y) < minGap) { ok = false; break; }
      }
      if (!ok) continue;
      list.push({ x, y });
      placed += 1;
    }
  }

  function reset() {
    state.day = 1;
    state.time = 0.06;
    state.phase = 'day';
    state.elapsed = 0;
    state.player = { x: 640, y: 380, dir: -Math.PI / 2, hp: 100, hunger: 100, swingT: 0, swingCd: 0, hurtT: 0, chopCd: 0 };
    state.inv = { wood: 0, stone: 0, berry: 0, meat: 0 };
    state.trees = [];
    state.rocks = [];
    state.bushes = [];
    state.decor = [];
    state.fires = [];
    state.shelters = [];
    state.spikes = [];
    state.wolves = [];
    state.particles = [];
    state.floaters = [];
    state.kills = 0;
    state.gathered = 0;
    state.built = 0;
    state.over = false;
    state.victory = false;
    state.continued = false;
    state.message = '';
    state.messageT = 0;
    state.spawnT = 0;
    state.nightTarget = 0;
    state.nightSpawned = 0;
    const all = [];
    scatter(14, 110, 70, all);
    state.trees = all.map((p) => ({ ...p, hp: RESOURCE.tree.hits, shake: 0, kind: 'tree' }));
    const rocksAt = [];
    scatter(8, 90, 80, rocksAt);
    state.rocks = rocksAt.map((p) => ({ ...p, hp: RESOURCE.rock.hits, shake: 0, kind: 'rock' }));
    const bushAt = [];
    scatter(8, 90, 80, bushAt);
    state.bushes = bushAt.map((p) => ({ ...p, berries: RESOURCE.bush.berries, regrow: 0, kind: 'bush' }));
    for (let i = 0; i < 110; i += 1) {
      state.decor.push({ x: 20 + random() * (FIELD.width - 40), y: 60 + random() * (FIELD.height - 80), kind: random() < 0.7 ? 'tuft' : 'flower', s: 0.6 + random() * 0.8 });
    }
    for (let i = 0; i < 10; i += 1) {
      state.decor.push({ x: 40 + random() * (FIELD.width - 80), y: 80 + random() * (FIELD.height - 120), kind: 'patch', s: 0.7 + random() * 0.9 });
    }
    // A couple of trees close to the start, so the first minutes are gathering, not walking.
    state.trees.push({ x: 520, y: 300, hp: RESOURCE.tree.hits, shake: 0, kind: 'tree' });
    state.trees.push({ x: 760, y: 300, hp: RESOURCE.tree.hits, shake: 0, kind: 'tree' });
    state.bushes.push({ x: 560, y: 500, berries: RESOURCE.bush.berries, regrow: 0, kind: 'bush' });
  }

  function say(text) {
    state.message = text;
    state.messageT = 3;
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, life: 1.2, color: color || '#ffffff' });
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * TAU;
      const v = (speed || 60) * (0.4 + random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + random() * 0.4, maxLife: 0.9, color, size: 2 + random() * 3 });
    }
  }

  function collideCircle(x, y, radius) {
    // Trees, rocks, shelters, spikes and lit fires are solid; the survivor and the
    // wolves slide around them instead of passing through.
    const solids = [];
    for (const t of state.trees) solids.push({ x: t.x, y: t.y, r: RESOURCE.tree.radius });
    for (const r of state.rocks) solids.push({ x: r.x, y: r.y, r: RESOURCE.rock.radius });
    for (const s of state.shelters) solids.push({ x: s.x, y: s.y, r: BUILD.shelter.radius });
    for (const s of state.spikes) solids.push({ x: s.x, y: s.y, r: BUILD.spikes.radius });
    for (const f of state.fires) solids.push({ x: f.x, y: f.y, r: 16 });
    for (const s of solids) {
      const d = dist(x, y, s.x, s.y);
      const min = radius + s.r;
      if (d > 0.01 && d < min) {
        const push = (min - d) / d;
        x += (x - s.x) * push;
        y += (y - s.y) * push;
      }
    }
    return { x, y };
  }

  function nearestResource(x, y, maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const list of [state.trees, state.rocks, state.bushes]) {
      for (const node of list) {
        const d = dist(x, y, node.x, node.y);
        if (d < bestD) { bestD = d; best = node; }
      }
    }
    return best;
  }

  function chopNode(node) {
    let events = 0;
    if (node.kind === 'tree') {
      node.hp -= 1;
      node.shake = 0.3;
      state.inv.wood += RESOURCE.tree.wood;
      state.gathered += 1;
      floater(node.x, node.y - 26, '+1 Wood', '#ffd23e');
      burst(node.x, node.y, '#9c7040', 6, 70);
      events |= EVENT_CHOP;
      if (node.hp <= 0) {
        state.trees = state.trees.filter((t) => t !== node);
        floater(node.x, node.y - 26, 'Tree felled!', '#ffffff');
        burst(node.x, node.y, '#3f8a35', 14, 110);
      }
    } else if (node.kind === 'rock') {
      node.hp -= 1;
      node.shake = 0.3;
      state.inv.stone += RESOURCE.rock.stone;
      state.gathered += 1;
      floater(node.x, node.y - 24, '+1 Stone', '#d7d7de');
      burst(node.x, node.y, '#8d8d94', 6, 70);
      events |= EVENT_CHOP;
      if (node.hp <= 0) {
        state.rocks = state.rocks.filter((r) => r !== node);
        burst(node.x, node.y, '#8d8d94', 14, 110);
      }
    } else if (node.kind === 'bush') {
      if (node.berries > 0) {
        node.berries -= 1;
        state.inv.berry += 1;
        state.gathered += 1;
        floater(node.x, node.y - 24, '+1 Berry', '#ff7a6b');
        burst(node.x, node.y, '#c0392b', 5, 50);
        events |= EVENT_PICKUP;
        if (node.berries === 0) node.regrow = RESOURCE.bush.regrow;
      }
    }
    return events;
  }

  function swingAxe() {
    const p = state.player;
    let events = EVENT_SWING;
    let hitSomething = false;
    for (const wolf of state.wolves) {
      const d = dist(p.x, p.y, wolf.x, wolf.y);
      if (d > PLAYER.swingRange + WOLF.radius) continue;
      const bearing = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      if (Math.abs(angleDiff(p.dir, bearing)) > PLAYER.swingArc / 2 + 0.3) continue;
      wolf.hp -= PLAYER.swingDamage;
      wolf.flash = 0.25;
      burst(wolf.x, wolf.y, '#ff5a4e', 8, 90);
      events |= EVENT_HIT;
      hitSomething = true;
      if (wolf.hp <= 0) {
        state.wolves = state.wolves.filter((w) => w !== wolf);
        state.inv.meat += WOLF.meat;
        state.kills += 1;
        floater(wolf.x, wolf.y - 20, `Wolf down! +${WOLF.meat} Meat`, '#ffb199');
        burst(wolf.x, wolf.y, '#7d7d88', 16, 120);
        events |= EVENT_WOLF_DIE;
      }
    }
    if (!hitSomething) {
      // No wolf in the arc: the axe falls on the nearest resource instead.
      const node = nearestResource(p.x + Math.cos(p.dir) * 30, p.y + Math.sin(p.dir) * 30, PLAYER.gatherRange);
      if (node) events |= chopNode(node);
    }
    return events;
  }

  function interact() {
    const p = state.player;
    let events = 0;
    // Berries first, then feeding a fire, then chopping.
    let best = null;
    let bestD = PLAYER.gatherRange;
    for (const b of state.bushes) {
      if (b.berries <= 0) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = b; }
    }
    if (best) return chopNode(best);
    for (const f of state.fires) {
      if (dist(p.x, p.y, f.x, f.y) < PLAYER.gatherRange + 10) {
        if (state.inv.wood <= 0) { say('No wood to feed the fire.'); return 0; }
        state.inv.wood -= 1;
        f.fuel += FIRE_FUEL_PER_WOOD;
        floater(f.x, f.y - 30, 'Fire fed (+60s)', '#ffd23e');
        return EVENT_PICKUP;
      }
    }
    const node = nearestResource(p.x, p.y, PLAYER.gatherRange);
    if (node && p.chopCd <= 0) {
      p.chopCd = 0.35;
      events |= chopNode(node);
    }
    return events;
  }

  function eat(kind) {
    const p = state.player;
    if (kind === 'berry') {
      if (state.inv.berry <= 0) { say('No berries to eat.'); return 0; }
      state.inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berry);
      floater(p.x, p.y - 26, `+${FOOD.berry} Hunger`, '#ff7a6b');
      return EVENT_EAT;
    }
    if (state.inv.meat <= 0) { say('No meat to eat.'); return 0; }
    state.inv.meat -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.meat);
    floater(p.x, p.y - 26, `+${FOOD.meat} Hunger`, '#ffb199');
    return EVENT_EAT;
  }

  function tryBuild(kind, x, y) {
    const p = state.player;
    const recipe = BUILD[kind];
    if (!recipe) return 0;
    if (dist(p.x, p.y, x, y) > PLAYER.buildRange) { say('Too far away to build there.'); return 0; }
    if (x < 50 || x > FIELD.width - 50 || y < 90 || y > FIELD.height - 40) { say('Cannot build there.'); return 0; }
    if (state.inv.wood < recipe.wood || state.inv.stone < recipe.stone) {
      say(`Need ${recipe.wood} wood${recipe.stone ? ` and ${recipe.stone} stone` : ''}.`);
      return 0;
    }
    for (const s of [...state.fires, ...state.shelters, ...state.spikes]) {
      if (dist(x, y, s.x, s.y) < 70) { say('Too close to another build.'); return 0; }
    }
    for (const node of [...state.trees, ...state.rocks, ...state.bushes]) {
      if (dist(x, y, node.x, node.y) < 60) { say('Something is in the way.'); return 0; }
    }
    state.inv.wood -= recipe.wood;
    state.inv.stone -= recipe.stone;
    state.built += 1;
    if (kind === 'campfire') {
      state.fires.push({ x, y, fuel: BUILD.campfire.fuel });
      floater(x, y - 34, 'Campfire lit!', '#ffd23e');
      burst(x, y, '#ff8c1a', 12, 80);
      return EVENT_BUILD | EVENT_FIRE;
    }
    if (kind === 'shelter') {
      state.shelters.push({ x, y });
      floater(x, y - 40, 'Shelter raised!', '#ffffff');
      return EVENT_BUILD;
    }
    state.spikes.push({ x, y, hp: BUILD.spikes.hp });
    floater(x, y - 26, 'Spikes set!', '#ffffff');
    return EVENT_BUILD;
  }

  function spawnWolf() {
    const p = state.player;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      const side = Math.floor(random() * 4);
      if (side === 0) { x = 40 + random() * (FIELD.width - 80); y = 70; }
      else if (side === 1) { x = 40 + random() * (FIELD.width - 80); y = FIELD.height - 30; }
      else if (side === 2) { x = 40; y = 80 + random() * (FIELD.height - 120); }
      else { x = FIELD.width - 40; y = 80 + random() * (FIELD.height - 120); }
      if (dist(x, y, p.x, p.y) > 320) break;
    }
    const speed = Math.min(WOLF.maxSpeed, WOLF.baseSpeed + (state.day - 1) * WOLF.speedPerDay);
    state.wolves.push({ x, y, hp: WOLF.hp, speed, atkCd: 0, flash: 0, orbit: random() * TAU, fleeing: false, fleeT: 0 });
    state.nightSpawned += 1;
    return true;
  }

  function stepWolves(dt) {
    const p = state.player;
    for (const wolf of state.wolves) {
      wolf.atkCd = Math.max(0, wolf.atkCd - dt);
      wolf.flash = Math.max(0, (wolf.flash || 0) - dt);
      let tx = p.x;
      let ty = p.y;
      let speed = wolf.speed;
      if (wolf.fleeing) {
        // Dawn: run for the nearest edge and vanish.
        wolf.fleeT += dt;
        const cx = FIELD.width / 2;
        const cy = FIELD.height / 2;
        tx = wolf.x + (wolf.x - cx);
        ty = wolf.y + (wolf.y - cy);
        speed *= 1.45;
        if (wolf.fleeT > 4 || wolf.x < 10 || wolf.x > FIELD.width - 10 || wolf.y < 40 || wolf.y > FIELD.height - 10) {
          state.wolves = state.wolves.filter((w) => w !== wolf);
          continue;
        }
      } else if (state.phase === 'night' || state.phase === 'dusk') {
        // A lit campfire holds wolves at bay: they circle its light, waiting.
        let warded = false;
        for (const f of state.fires) {
          if (f.fuel > 0 && dist(wolf.x, wolf.y, f.x, f.y) < BUILD.campfire.ward && dist(p.x, p.y, f.x, f.y) < BUILD.campfire.ward) {
            warded = true;
            break;
          }
        }
        if (warded) {
          wolf.orbit += dt * 0.5;
          const fire = state.fires[0];
          const cx = fire ? fire.x : p.x;
          const cy = fire ? fire.y : p.y;
          tx = cx + Math.cos(wolf.orbit) * (BUILD.campfire.ward + 10);
          ty = cy + Math.sin(wolf.orbit) * (BUILD.campfire.ward + 10);
          speed *= 0.7;
        }
      }
      const d = dist(wolf.x, wolf.y, tx, ty);
      if (d > 1) {
        let nx = wolf.x + ((tx - wolf.x) / d) * speed * dt;
        let ny = wolf.y + ((ty - wolf.y) / d) * speed * dt;
        // Spikes block the charge: the wolf stops and tears at them.
        let blocked = null;
        for (const s of state.spikes) {
          if (dist(nx, ny, s.x, s.y) < WOLF.radius + BUILD.spikes.radius - 4) { blocked = s; break; }
        }
        if (blocked) {
          if (wolf.atkCd <= 0) {
            wolf.atkCd = 1.0;
            blocked.hp -= 12;
            burst(blocked.x, blocked.y, '#9c7040', 5, 60);
            if (blocked.hp <= 0) {
              state.spikes = state.spikes.filter((s) => s !== blocked);
              floater(blocked.x, blocked.y - 20, 'Spikes broken!', '#ff7a6b');
            }
          }
        } else {
          const moved = collideCircle(nx, ny, WOLF.radius);
          // Wolves do not push through trees or the shelter.
          nx = moved.x;
          ny = moved.y;
          wolf.x = nx;
          wolf.y = ny;
        }
      }
      // Separation: wolves do not pile onto one spot.
      for (const other of state.wolves) {
        if (other === wolf) continue;
        const dd = dist(wolf.x, wolf.y, other.x, other.y);
        if (dd > 0.01 && dd < 30) {
          wolf.x += ((wolf.x - other.x) / dd) * 12 * dt;
          wolf.y += ((wolf.y - other.y) / dd) * 12 * dt;
        }
      }
      // The bite.
      if (!wolf.fleeing && dist(wolf.x, wolf.y, p.x, p.y) < WOLF.biteRange && wolf.atkCd <= 0 && p.hurtT <= 0) {
        wolf.atkCd = WOLF.attackCooldown;
        p.hp -= WOLF.damage;
        p.hurtT = PLAYER.hurtCooldown;
        const kb = Math.atan2(p.y - wolf.y, p.x - wolf.x);
        const moved = collideCircle(p.x + Math.cos(kb) * 16, p.y + Math.sin(kb) * 16, PLAYER.radius);
        p.x = moved.x;
        p.y = moved.y;
        burst(p.x, p.y, '#ff5a4e', 8, 90);
        floater(p.x, p.y - 26, `-${WOLF.damage} HP`, '#ff5a4e');
        return EVENT_HURT;
      }
    }
    return 0;
  }

  /**
   * Advance the world one fixed step. `orders` carries what the survivor is doing this
   * step: movement, aim, a swing, an interact, eating, or a build placement. In title
   * mode the clearing idles: time drifts and nothing hunts.
   */
  function step(dt, orders, titleMode) {
    let events = 0;
    const p = state.player;
    if (titleMode) {
      state.time += (dt / DAY_LENGTH) * 0.4;
      if (state.time >= 1) state.time -= 1;
      state.phase = phaseOf(state.time);
      updateFx(dt);
      return 0;
    }
    if (state.over || state.victory) {
      updateFx(dt);
      return 0;
    }
    state.elapsed += dt;

    // --- the day turns ---
    const prevPhase = state.phase;
    state.time += dt / DAY_LENGTH;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      if (state.day > NIGHTS_TO_WIN && !state.victory && !state.continued) {
        state.victory = true;
        events |= EVENT_WIN;
      } else {
        events |= EVENT_DAY;
      }
    }
    state.phase = phaseOf(state.time);
    if (prevPhase !== state.phase) {
      if (state.phase === 'night') {
        state.nightTarget = Math.min(WOLF.maxPack, WOLF.basePack + (state.day - 1) * WOLF.packPerDay);
        state.nightSpawned = 0;
        state.spawnT = 0;
        for (let i = 0; i < state.nightTarget; i += 1) spawnWolf();
        say(`Night ${state.day} — wolves are coming!`);
        events |= EVENT_NIGHT | EVENT_GROWL;
      }
      if (state.phase === 'dawn') {
        for (const wolf of state.wolves) wolf.fleeing = true;
      }
    }
    // Reinforcements trickle in while the night lasts.
    if (state.phase === 'night') {
      state.spawnT += dt;
      if (state.spawnT > WOLF.spawnEvery && state.wolves.length < state.nightTarget) {
        state.spawnT = 0;
        spawnWolf();
        events |= EVENT_GROWL;
      }
    }

    // --- the survivor moves ---
    const mx = orders.mx || 0;
    const my = orders.my || 0;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      const nx = p.x + (mx / Math.max(1, len)) * PLAYER.speed * dt;
      const ny = p.y + (my / Math.max(1, len)) * PLAYER.speed * dt;
      const moved = collideCircle(nx, ny, PLAYER.radius);
      p.x = Math.max(30, Math.min(FIELD.width - 30, moved.x));
      p.y = Math.max(70, Math.min(FIELD.height - 30, moved.y));
      if (orders.aim === undefined || orders.aim === null) p.dir = Math.atan2(my, mx);
    }
    if (orders.aim !== undefined && orders.aim !== null) p.dir = orders.aim;
    p.swingCd = Math.max(0, p.swingCd - dt);
    p.swingT = Math.max(0, p.swingT - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.chopCd = Math.max(0, p.chopCd - dt);
    if (orders.swing && p.swingCd <= 0) {
      p.swingCd = PLAYER.swingCooldown;
      p.swingT = 0.28;
      events |= swingAxe();
    }
    if (orders.interact) events |= interact();
    if (orders.eatBerry) events |= eat('berry');
    if (orders.eatMeat) events |= eat('meat');
    if (orders.place) events |= tryBuild(orders.place.kind, orders.place.x, orders.place.y);

    // --- hunger and health ---
    const inShelter = state.shelters.some((s) => dist(p.x, p.y, s.x, s.y) < BUILD.shelter.healRange);
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * (inShelter ? 0.5 : 1) * dt);
    if (p.hunger <= 0) p.hp -= PLAYER.starveDamage * dt;
    let healing = 0;
    for (const f of state.fires) {
      if (f.fuel > 0 && dist(p.x, p.y, f.x, f.y) < BUILD.campfire.healRange) healing += BUILD.campfire.heal;
    }
    if (inShelter) healing += BUILD.shelter.heal;
    if (healing > 0) p.hp = Math.min(PLAYER.maxHealth, p.hp + healing * dt);

    // --- fires burn down, bushes regrow ---
    for (const f of state.fires) {
      f.fuel = Math.max(0, f.fuel - dt);
      if (f.fuel > 0 && random() < dt * 6) {
        state.particles.push({ x: f.x + (random() - 0.5) * 16, y: f.y - 8, vx: (random() - 0.5) * 8, vy: -22 - random() * 14, life: 0.8 + random() * 0.6, maxLife: 1.4, color: '#ffb347', size: 2 + random() * 2 });
      }
    }
    for (const b of state.bushes) {
      if (b.berries === 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = RESOURCE.bush.berries;
      }
    }
    for (const t of state.trees) t.shake = Math.max(0, t.shake - dt);
    for (const r of state.rocks) r.shake = Math.max(0, r.shake - dt);

    events |= stepWolves(dt);

    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    if (state.messageT > 0) state.messageT -= dt;
    updateFx(dt);
    return events;
  }

  function updateFx(dt) {
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const fl of state.floaters) {
      fl.y -= 26 * dt;
      fl.life -= dt;
    }
    state.floaters = state.floaters.filter((fl) => fl.life > 0);
  }

  reset();
  return { state, reset, step, spawnWolf, darknessOf, phaseOf };
}

export { darknessOf as worldDarkness };
