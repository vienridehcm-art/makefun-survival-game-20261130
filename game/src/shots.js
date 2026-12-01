// The screenshot scenes behind ?shot=day|night|build|title. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (walk to the nearest
// tree and chop it, stand by the fire while wolves circle, raise a camp), so the frame
// is what a short game really looks like and the same seed always gives the same frame.

import { BUILD, FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Walk toward a point; returns movement orders for one step. */
function walkTo(state, x, y) {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { mx: 0, my: 0 };
  return { mx: dx / d, my: dy / d };
}

function runSteps(world, seconds, ordersFn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, ordersFn(world.state, i));
  }
}

function nearestTree(state) {
  let best = null;
  let bestD = Infinity;
  for (const t of state.trees) {
    const d = Math.hypot(t.x - state.player.x, t.y - state.player.y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

/**
 * Set `world` to the named scene (day, night, build or title; any other name is title)
 * and return the screen to draw over it, the best score to show, and the build panel
 * state (menu open, a build selected, the ghost position) for the renderer.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'day') {
    // Mid-morning: the survivor walks to one tree near the start and chops it. The run
    // is cut short while the tree still stands (one hit left, shaking, mid-swing),
    // so the frame shows the gathering itself, not the stump afterwards.
    state.time = 0.18;
    state.phase = 'day';
    const target = nearestTree(state);
    runSteps(world, 1.2, (s) => {
      if (!target || !s.trees.includes(target)) return { mx: 0, my: 0, aim: target ? Math.atan2(target.y - s.player.y, target.x - s.player.x) : 0 };
      const orders = walkTo(s, target.x, target.y);
      const d = Math.hypot(target.x - s.player.x, target.y - s.player.y);
      if (d < 64) {
        orders.aim = Math.atan2(target.y - s.player.y, target.x - s.player.x);
        orders.swing = true;
      }
      return orders;
    });
    return { screen: SCREEN_PLAY, best: 0, build: { menuOpen: false, selected: null, mouse: null } };
  }
  if (name === 'night') {
    // Night two: a campfire burns, the survivor stands in its light, two wolves circle
    // just beyond it, and a third closes in from the dark.
    state.time = 0.64;
    state.phase = 'night';
    state.day = 2;
    state.inv = { wood: 9, stone: 6, berry: 4, meat: 2 };
    const p = state.player;
    state.fires.push({ x: p.x + 70, y: p.y - 20, fuel: 120 });
    state.wolves.push({ x: p.x + 210, y: p.y - 120, hp: 60, speed: 120, atkCd: 0, flash: 0, orbit: 0.6, fleeing: false, fleeT: 0 });
    state.wolves.push({ x: p.x - 190, y: p.y + 130, hp: 60, speed: 120, atkCd: 0, flash: 0, orbit: 2.4, fleeing: false, fleeT: 0 });
    state.wolves.push({ x: p.x + 40, y: p.y - 320, hp: 60, speed: 120, atkCd: 0, flash: 0, orbit: 4.2, fleeing: false, fleeT: 0 });
    state.nightTarget = 3;
    runSteps(world, 5, () => ({ mx: 0, my: 0, aim: Math.atan2(-120, 210) }));
    return { screen: SCREEN_PLAY, best: 0, build: { menuOpen: false, selected: null, mouse: null } };
  }
  if (name === 'build') {
    // Late afternoon: a camp with a fire, a shelter and spikes already raised, the
    // build menu open with the campfire picked and its ghost on the ground.
    state.time = 0.32;
    state.phase = 'day';
    state.inv = { wood: 18, stone: 11, berry: 6, meat: 3 };
    state.gathered = 14;
    state.built = 3;
    const p = state.player;
    state.fires.push({ x: p.x - 120, y: p.y + 40, fuel: 130 });
    state.shelters.push({ x: p.x + 150, y: p.y - 60 });
    // Spikes below the menu panel, where the frame shows them.
    state.spikes.push({ x: p.x - 40, y: p.y + 150, hp: BUILD.spikes.hp });
    state.spikes.push({ x: p.x + 30, y: p.y + 150, hp: BUILD.spikes.hp });
    runSteps(world, 1, () => ({ mx: 0, my: 0 }));
    // The ghost goes on a spot that is actually clear of trees, rocks and builds.
    let ghost = { x: p.x + 40, y: p.y + 120 };
    const clear = (x, y) => {
      for (const s of [...state.fires, ...state.shelters, ...state.spikes]) {
        if (Math.hypot(x - s.x, y - s.y) < 70) return false;
      }
      for (const node of [...state.trees, ...state.rocks, ...state.bushes]) {
        if (Math.hypot(x - node.x, y - node.y) < 60) return false;
      }
      return true;
    };
    for (const [dx, dy] of [[40, 120], [-160, 120], [160, 90], [-40, -140], [120, 140], [-180, -40]]) {
      if (clear(p.x + dx, p.y + dy)) { ghost = { x: p.x + dx, y: p.y + dy }; break; }
    }
    return {
      screen: SCREEN_PLAY,
      best: 0,
      build: { menuOpen: true, selected: 'campfire', mouse: ghost },
    };
  }
  if (name === 'over') {
    // Game over: the night claimed the survivor on night two.
    state.time = 0.7;
    state.phase = 'night';
    state.day = 3;
    state.player.hp = 0;
    state.kills = 3;
    state.gathered = 12;
    state.built = 1;
    state.over = true;
    return { screen: SCREEN_OVER, best: 2, build: { menuOpen: false, selected: null, mouse: null } };
  }
  if (name === 'win') {
    // Victory: dawn breaks on day four, three nights survived.
    state.time = 0.04;
    state.phase = 'day';
    state.day = 4;
    state.kills = 5;
    state.gathered = 22;
    state.built = 4;
    state.victory = true;
    return { screen: SCREEN_WIN, best: 3, build: { menuOpen: false, selected: null, mouse: null } };
  }
  // Title backdrop: the survivor idles in the clearing on a bright afternoon.
  state.time = 0.3;
  state.phase = 'day';
  runSteps(world, 4, () => ({ mx: 0, my: 0 }));
  return { screen: SCREEN_TITLE, best: 2, build: { menuOpen: false, selected: null, mouse: null } };
}
