// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the clearing. ?shot=day|night|build|title (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, NIGHTS_TO_WIN, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_CHOP, EVENT_DAY, EVENT_EAT, EVENT_FIRE, EVENT_GROWL, EVENT_HIT, EVENT_HURT, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP, EVENT_SWING, EVENT_WIN, EVENT_WOLF_DIE } from './world.js';
import { ACTION_BUILD_1, ACTION_BUILD_2, ACTION_BUILD_3, ACTION_BUILD_MENU, ACTION_CONFIRM, ACTION_EAT_BERRY, ACTION_EAT_MEAT, ACTION_INTERACT, ACTION_MUTE, ACTION_PAUSE, ACTION_SWING, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
// Debug hook for play-testing: the live world, readable from the console.
window.__ember = { state: world.state, world };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best haul then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.build, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Build panel state: the menu, the armed build, and where the pointer is in the field.
  const build = { menuOpen: false, selected: null, mouse: null };
  let pendingPlace = null;
  // Debug hooks for play-testing: the build panel and the current screen.
  window.__ember.build = build;
  window.__ember.screen = () => screen;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    build.menuOpen = false;
    build.selected = null;
    pendingPlace = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Gather wood and berries before dark.');
  }

  function endGame(victory) {
    const nights = world.state.day - 1;
    if (nights > best) {
      best = nights;
      saveBest(best);
    }
    screen = victory ? SCREEN_WIN : SCREEN_OVER;
    announce(victory ? `You survived ${NIGHTS_TO_WIN} nights in Emberwood!` : `The night claimed you after ${nights} nights.`);
  }

  /** The pointer's position in field coordinates, or null before it has ever moved. */
  function pointerWorld() {
    const pointer = input.pointer();
    if (!pointer) return null;
    const view = renderer.view;
    return {
      x: (pointer.x - view.x) / view.scale,
      y: (pointer.y - view.y) / view.scale,
    };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_WIN) {
      // Keep surviving past the win, in the same clearing.
      world.state.victory = false;
      world.state.continued = true;
      screen = SCREEN_PLAY;
      announce('Onward — the clearing is yours a while longer.');
    } else if (actions & ACTION_EAT_MEAT && screen === SCREEN_WIN) {
      // R on the win screen starts a fresh clearing.
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen !== SCREEN_PLAY) return 0;
    if (actions & ACTION_BUILD_MENU) {
      build.menuOpen = !build.menuOpen;
      if (!build.menuOpen) build.selected = null;
    }
    if (actions & ACTION_BUILD_1) { build.selected = 'campfire'; build.menuOpen = true; }
    if (actions & ACTION_BUILD_2) { build.selected = 'shelter'; build.menuOpen = true; }
    if (actions & ACTION_BUILD_3) { build.selected = 'spikes'; build.menuOpen = true; }
    if (actions & ACTION_PAUSE) {
      build.menuOpen = false;
      build.selected = null;
    }
    const orders = { mx: 0, my: 0, aim: null, swing: false, interact: false, eatBerry: false, eatMeat: false, place: null };
    const move = input.move();
    orders.mx = move.x;
    orders.my = move.y;
    const mouse = pointerWorld();
    build.mouse = mouse;
    if (mouse) {
      orders.aim = Math.atan2(mouse.y - world.state.player.y, mouse.x - world.state.player.x);
    }
    if (actions & ACTION_SWING) {
      if (build.selected && mouse) {
        pendingPlace = { kind: build.selected, x: mouse.x, y: mouse.y };
      } else {
        orders.swing = true;
      }
    }
    if (actions & ACTION_INTERACT) orders.interact = true;
    if (actions & ACTION_EAT_BERRY) orders.eatBerry = true;
    if (actions & ACTION_EAT_MEAT) orders.eatMeat = true;
    if (pendingPlace) {
      orders.place = pendingPlace;
      pendingPlace = null;
    }
    return orders;
  }

  function step(orders) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, {}, true);
      return;
    }
    const events = world.step(STEP, orders, false);
    if (events & EVENT_SWING) audio.swing();
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_FIRE) audio.fire();
    if (events & EVENT_HIT) audio.chop();
    if (events & EVENT_WOLF_DIE) audio.wolfDie();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_DAY) { audio.dawn(); announce(`Day ${world.state.day} — dawn breaks.`); }
    if (events & EVENT_NIGHT) { audio.nightfall(); announce(`Night ${world.state.day} — wolves are coming!`); }
    if (events & EVENT_GROWL) audio.growl();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const orders = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(orders || {});
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, build, audio.isMuted());
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwood. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
