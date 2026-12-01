// The painter: the clearing, the survivor, the wolves, the firelight and the HUD, all
// drawn from the world state each frame. The logical field is 1280x720; the canvas is
// scaled to the window with letterboxing, so the game looks the same at any size.
// Night is a darkness layer with holes punched for the survivor and every campfire.

import { BUILD, COLORS, FIELD, FOOD, PLAYER, RESOURCE, WOLF } from './config.js';
import { darknessOf } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

const TAU = Math.PI * 2;

function phaseName(time) {
  if (time < 0.25) return 'Morning';
  if (time < 0.5) return 'Afternoon';
  if (time < 0.6) return 'Dusk';
  if (time < 0.9) return 'Night';
  return 'Dawn';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10, 20, 12, 0.55)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * Math.min(1, frac), h - 4, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  if (text !== undefined) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  }
}

function heart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.2, y, x - s * 0.6, y - s, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.6, y - s, x + s * 1.2, y, x, y + s * 0.9);
  ctx.fill();
}

function drawTree(ctx, t, time) {
  const shake = t.shake > 0 ? Math.sin(time * 40) * t.shake * 8 : 0;
  const x = t.x + shake;
  const y = t.y;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 20, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.wood;
  ctx.fillRect(x - 5, y - 6, 10, 22);
  ctx.fillStyle = COLORS.leaf;
  ctx.beginPath();
  ctx.arc(x - 13, y - 14, 15, 0, TAU);
  ctx.arc(x + 13, y - 14, 15, 0, TAU);
  ctx.arc(x, y - 28, 18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.leafLight;
  ctx.beginPath();
  ctx.arc(x - 6, y - 26, 10, 0, TAU);
  ctx.arc(x + 8, y - 18, 8, 0, TAU);
  ctx.fill();
  if (t.hp < RESOURCE.tree.hits) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥'.repeat(t.hp), x, y - 48);
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(r.x, r.y + 10, 18, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.stoneDark;
  ctx.beginPath();
  ctx.moveTo(r.x - 18, r.y + 8);
  ctx.lineTo(r.x - 12, r.y - 12);
  ctx.lineTo(r.x + 4, r.y - 16);
  ctx.lineTo(r.x + 18, r.y - 4);
  ctx.lineTo(r.x + 14, r.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.stone;
  ctx.beginPath();
  ctx.moveTo(r.x - 12, r.y - 10);
  ctx.lineTo(r.x + 2, r.y - 13);
  ctx.lineTo(r.x + 13, r.y - 3);
  ctx.lineTo(r.x - 2, r.y + 2);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, b) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 10, 18, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2a5d24';
  ctx.beginPath();
  ctx.arc(b.x - 10, b.y, 11, 0, TAU);
  ctx.arc(b.x + 10, b.y, 11, 0, TAU);
  ctx.arc(b.x, b.y - 8, 13, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3f8a35';
  ctx.beginPath();
  ctx.arc(b.x - 4, b.y - 8, 7, 0, TAU);
  ctx.arc(b.x + 7, b.y - 2, 6, 0, TAU);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = COLORS.berry;
    const spots = [[-9, -4], [2, -12], [10, -2], [-2, 2], [8, -10]];
    for (let i = 0; i < b.berries; i += 1) {
      ctx.beginPath();
      ctx.arc(b.x + spots[i][0], b.y + spots[i][1], 3.5, 0, TAU);
      ctx.fill();
    }
  }
}

function drawFire(ctx, f, time) {
  const lit = f.fuel > 0;
  const flick = lit ? 1 + Math.sin(time * 11 + f.x) * 0.12 + Math.sin(time * 23) * 0.08 : 1;
  // Warm light pool on the grass.
  if (lit) {
    const glow = ctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, BUILD.campfire.light * flick);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(f.x, f.y, BUILD.campfire.light * flick, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.stoneDark;
  const ring = [[-18, 6], [-8, 14], [6, 15], [16, 6], [14, -8], [-14, -8]];
  for (const [dx, dy] of ring) {
    ctx.beginPath();
    ctx.arc(f.x + dx, f.y + dy, 5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = COLORS.wood;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.x - 10, f.y + 4);
  ctx.lineTo(f.x + 10, f.y - 4);
  ctx.moveTo(f.x + 10, f.y + 4);
  ctx.lineTo(f.x - 10, f.y - 4);
  ctx.stroke();
  if (lit) {
    const h = 26 * flick;
    ctx.fillStyle = COLORS.fireOuter;
    ctx.beginPath();
    ctx.moveTo(f.x - 11, f.y + 2);
    ctx.quadraticCurveTo(f.x - 8, f.y - h, f.x, f.y - h - 8 * flick);
    ctx.quadraticCurveTo(f.x + 8, f.y - h, f.x + 11, f.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.fireMid;
    ctx.beginPath();
    ctx.moveTo(f.x - 7, f.y + 2);
    ctx.quadraticCurveTo(f.x - 5, f.y - h * 0.7, f.x, f.y - h * 0.85);
    ctx.quadraticCurveTo(f.x + 5, f.y - h * 0.7, f.x + 7, f.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.moveTo(f.x - 4, f.y + 2);
    ctx.quadraticCurveTo(f.x - 2, f.y - h * 0.45, f.x, f.y - h * 0.55);
    ctx.quadraticCurveTo(f.x + 2, f.y - h * 0.45, f.x + 4, f.y + 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath();
    ctx.arc(f.x, f.y - 2, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OUT — feed wood (E)', f.x, f.y - 26);
  }
}

function drawShelter(ctx, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 12, 34, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a9804e';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 12);
  ctx.lineTo(s.x, s.y - 30);
  ctx.lineTo(s.x + 34, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6b46';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 12);
  ctx.lineTo(s.x, s.y - 30);
  ctx.lineTo(s.x, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c1f14';
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y + 12);
  ctx.lineTo(s.x, s.y - 12);
  ctx.lineTo(s.x + 10, s.y + 12);
  ctx.closePath();
  ctx.fill();
}

function drawSpikes(ctx, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 10, 18, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.woodLight;
  const stakes = [[-10, 4], [0, -2], [10, 4], [-5, 8], [5, 9]];
  for (const [dx, dy] of stakes) {
    ctx.beginPath();
    ctx.moveTo(s.x + dx - 4, s.y + dy + 8);
    ctx.lineTo(s.x + dx, s.y + dy - 12);
    ctx.lineTo(s.x + dx + 4, s.y + dy + 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWolf(ctx, w, time) {
  const ang = Math.atan2(w.y - 360, w.x - 640); // unused, kept for shape
  void ang;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 10, 16, 6, 0, 0, TAU);
  ctx.fill();
  const flash = w.flash > 0;
  ctx.fillStyle = flash ? '#ffffff' : COLORS.wolf;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y, 18, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : COLORS.wolfDark;
  ctx.beginPath();
  ctx.moveTo(w.x - 14, w.y - 4);
  ctx.lineTo(w.x - 22, w.y - 2);
  ctx.lineTo(w.x - 14, w.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : COLORS.wolf;
  ctx.beginPath();
  ctx.arc(w.x + 14, w.y - 4, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : COLORS.wolfDark;
  ctx.beginPath();
  ctx.moveTo(w.x + 9, w.y - 11);
  ctx.lineTo(w.x + 11, w.y - 18);
  ctx.lineTo(w.x + 15, w.y - 10);
  ctx.closePath();
  ctx.moveTo(w.x + 16, w.y - 11);
  ctx.lineTo(w.x + 19, w.y - 18);
  ctx.lineTo(w.x + 22, w.y - 10);
  ctx.closePath();
  ctx.fill();
  // Eyes: they glow after dark.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(w.x + 15, w.y - 7, 2, 0, TAU);
  ctx.arc(w.x + 19, w.y - 5, 2, 0, TAU);
  ctx.fill();
  if (w.hp < WOLF.hp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 16, w.y - 26, 32, 5);
    ctx.fillStyle = '#e2481f';
    ctx.fillRect(w.x - 15, w.y - 25, 30 * (w.hp / WOLF.hp), 3);
  }
}

function drawPlayer(ctx, p, time) {
  const hurt = p.hurtT > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 14, 5, 0, 0, TAU);
  ctx.fill();
  const bob = Math.sin(time * 6) * 1;
  // Axe, swung in an arc while swingT runs.
  const swingAngle = p.swingT > 0 ? (0.28 - p.swingT) / 0.28 : 0;
  const axeAng = p.dir + (-1.2 + swingAngle * 2.4);
  const hx = p.x + Math.cos(axeAng) * 20;
  const hy = p.y + Math.sin(axeAng) * 20 + bob;
  ctx.strokeStyle = '#8a6b46';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.dir) * 8, p.y + Math.sin(p.dir) * 8 + bob);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(axeAng + 1.2) * 10, hy + Math.sin(axeAng + 1.2) * 10);
  ctx.lineTo(hx + Math.cos(axeAng - 1.2) * 10, hy + Math.sin(axeAng - 1.2) * 10);
  ctx.closePath();
  ctx.fill();
  // Body and hood.
  ctx.fillStyle = hurt ? '#ff8a7a' : COLORS.player;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 13, 0, TAU);
  ctx.fill();
  ctx.fillStyle = hurt ? '#ff8a7a' : COLORS.playerDark;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 8 + bob, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.skin;
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.dir) * 4, p.y - 8 + Math.sin(p.dir) * 4 + bob, 6.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2c2c2c';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.dir) * 6, p.y - 10 + Math.sin(p.dir) * 4 + bob, 1.6, 0, TAU);
  ctx.arc(p.x + Math.cos(p.dir) * 6, p.y - 6 + Math.sin(p.dir) * 4 + bob, 1.6, 0, TAU);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = FIELD.width;
  dark.height = FIELD.height;
  const dctx = dark.getContext('2d');
  const view = { x: 0, y: 0, scale: 1 };

  function resize() {
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.scale = scale;
    view.x = (canvas.width - FIELD.width * scale) / 2;
    view.y = (canvas.height - FIELD.height * scale) / 2;
  }

  function drawWorld(state, time) {
    // Ground.
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const d of state.decor) {
      if (d.kind === 'patch') {
        ctx.fillStyle = 'rgba(138, 107, 70, 0.35)';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 46 * d.s, 26 * d.s, 0.4, 0, TAU);
        ctx.fill();
      } else if (d.kind === 'tuft') {
        ctx.strokeStyle = COLORS.grassDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x - 4, d.y);
        ctx.lineTo(d.x - 5, d.y - 7 * d.s);
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x, d.y - 9 * d.s);
        ctx.moveTo(d.x + 4, d.y);
        ctx.lineTo(d.x + 5, d.y - 7 * d.s);
        ctx.stroke();
      } else {
        ctx.fillStyle = ['#e8e36a', '#e89ac0', '#ffffff'][Math.floor(d.x) % 3];
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.5 * d.s, 0, TAU);
        ctx.fill();
      }
    }
    // A dirt clearing where the survivor starts.
    ctx.fillStyle = 'rgba(138, 107, 70, 0.4)';
    ctx.beginPath();
    ctx.ellipse(640, 380, 90, 60, 0, 0, TAU);
    ctx.fill();

    for (const f of state.fires) drawFire(ctx, f, time);
    for (const s of state.shelters) drawShelter(ctx, s);
    for (const s of state.spikes) drawSpikes(ctx, s);
    for (const t of state.trees) drawTree(ctx, t, time);
    for (const r of state.rocks) drawRock(ctx, r);
    for (const b of state.bushes) drawBush(ctx, b);

    // Wolves behind the survivor, then the survivor, so the threat reads in front.
    const sorted = [...state.wolves].sort((a, b) => a.y - b.y);
    for (const w of sorted) drawWolf(ctx, w, time);
    drawPlayer(ctx, state.player, time);

    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const fl of state.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, fl.life));
      ctx.fillStyle = fl.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawNight(state) {
    const darkAmt = darknessOf(state.time);
    if (darkAmt <= 0.01) {
      // Dusk still warms the light.
      if (state.phase === 'dusk') {
        ctx.fillStyle = 'rgba(226, 112, 58, 0.12)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      }
      return;
    }
    dctx.clearRect(0, 0, FIELD.width, FIELD.height);
    dctx.fillStyle = `rgba(8, 14, 40, ${darkAmt})`;
    dctx.fillRect(0, 0, FIELD.width, FIELD.height);
    dctx.globalCompositeOperation = 'destination-out';
    const holes = [{ x: state.player.x, y: state.player.y, r: 130 }];
    for (const f of state.fires) {
      if (f.fuel > 0) holes.push({ x: f.x, y: f.y, r: BUILD.campfire.light });
    }
    for (const h of holes) {
      const g = dctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(h.x, h.y, h.r, 0, TAU);
      dctx.fill();
    }
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
  }

  function drawHud(state, build, muted) {
    const p = state.player;
    // Top-left: health and hunger.
    ctx.fillStyle = 'rgba(10, 20, 12, 0.45)';
    roundRect(ctx, 12, 12, 300, 66, 10);
    ctx.fill();
    heart(ctx, 30, 32, 7, '#ff5a4e');
    bar(ctx, 44, 20, 252, 20, p.hp / PLAYER.maxHealth, p.hp > 30 ? '#e2481f' : '#ff2e1f', 'HP', `${Math.ceil(p.hp)}`);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(30, 58, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(27, 55, 2.5, 0, TAU);
    ctx.arc(33, 57, 2.5, 0, TAU);
    ctx.fill();
    bar(ctx, 44, 48, 252, 20, p.hunger / PLAYER.maxHunger, '#ff9f1a', 'Food', `${Math.ceil(p.hunger)}`);

    // Top-centre: the day dial (sun/moon on the left, day and phase on the right).
    const cx = FIELD.width / 2;
    ctx.fillStyle = 'rgba(10, 20, 12, 0.45)';
    roundRect(ctx, cx - 130, 12, 260, 66, 10);
    ctx.fill();
    const dialX = cx - 98;
    const dialY = 45;
    const dialR = 21;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(dialX, dialY, dialR, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(dialX, dialY, dialR, Math.PI, Math.PI + Math.PI * Math.min(1, state.time));
    ctx.stroke();
    const ang = Math.PI + Math.PI * state.time;
    const ox = dialX + Math.cos(ang) * dialR;
    const oy = dialY + Math.sin(ang) * dialR;
    if (state.phase === 'night' || state.phase === 'dawn') {
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(ox, oy, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(8,14,40,0.6)';
      ctx.beginPath();
      ctx.arc(ox + 3, oy - 2, 6, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(ox, oy, 7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(ox + Math.cos(a) * 9, oy + Math.sin(a) * 9);
        ctx.lineTo(ox + Math.cos(a) * 12, oy + Math.sin(a) * 12);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${state.day}`, dialX + 34, 38);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(phaseName(state.time), dialX + 34, 60);
    if (state.phase === 'night' && state.wolves.length > 0) {
      ctx.fillStyle = '#ffb199';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Wolves out there: ${state.wolves.length}`, cx, 92);
    }

    // Top-right: the tally.
    ctx.fillStyle = 'rgba(10, 20, 12, 0.45)';
    roundRect(ctx, FIELD.width - 222, 12, 210, 66, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Wolves beaten: ${state.kills}`, FIELD.width - 208, 34);
    ctx.fillText(`Gathered: ${state.gathered}   Built: ${state.built}`, FIELD.width - 208, 56);
    ctx.textAlign = 'right';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(muted ? 'Muted (M)' : 'Sound on (M)', FIELD.width - 22, 74);

    // Bottom: the inventory bar.
    const inv = state.inv;
    const slots = [
      { label: 'Wood', n: inv.wood, color: '#9c7040', key: '' },
      { label: 'Stone', n: inv.stone, color: '#8d8d94', key: '' },
      { label: 'Berry', n: inv.berry, color: '#c0392b', key: 'Q eat' },
      { label: 'Meat', n: inv.meat, color: '#ffb199', key: 'R eat' },
    ];
    const bw = 118;
    const bx = (FIELD.width - slots.length * (bw + 8)) / 2;
    const by = FIELD.height - 56;
    ctx.font = 'bold 14px system-ui, sans-serif';
    slots.forEach((s, i) => {
      const x = bx + i * (bw + 8);
      ctx.fillStyle = 'rgba(10, 20, 12, 0.55)';
      roundRect(ctx, x, by, bw, 44, 8);
      ctx.fill();
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(x + 18, by + 22, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(`${s.label} ${s.n}`, x + 32, by + 18);
      if (s.key) {
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillText(s.key, x + 32, by + 34);
        ctx.font = 'bold 14px system-ui, sans-serif';
      }
    });
    // Build hint, bottom-left.
    ctx.fillStyle = 'rgba(10, 20, 12, 0.45)';
    roundRect(ctx, 12, FIELD.height - 56, 250, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('B build   1 fire  2 shelter  3 spikes', 24, FIELD.height - 38);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('E gather / feed fire   Space swing axe', 24, FIELD.height - 20);

    // Toast message.
    if (state.messageT > 0 && state.message) {
      ctx.globalAlpha = Math.min(1, state.messageT);
      ctx.fillStyle = 'rgba(10, 20, 12, 0.7)';
      const w = ctx.measureText(state.message).width + 28;
      roundRect(ctx, (FIELD.width - w) / 2, FIELD.height - 116, w, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, FIELD.height - 95);
      ctx.globalAlpha = 1;
    }

    // Build menu.
    if (build.menuOpen) {
      const cards = [
        { key: '1', name: 'Campfire', cost: '5 wood + 3 stone', note: 'Heals you, holds wolves back' },
        { key: '2', name: 'Shelter', cost: '8 wood + 4 stone', note: 'Rest here, hunger drains slower' },
        { key: '3', name: 'Spike trap', cost: '3 wood', note: 'Blocks and wounds wolves' },
      ];
      const cw = 250;
      const ch = 74;
      const cx0 = (FIELD.width - cards.length * (cw + 12)) / 2;
      const cy0 = 200;
      ctx.fillStyle = 'rgba(8, 14, 10, 0.72)';
      roundRect(ctx, cx0 - 16, cy0 - 44, cards.length * (cw + 12) + 20, ch + 84, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Build — pick one, then click the ground', FIELD.width / 2, cy0 - 18);
      cards.forEach((c, i) => {
        const x = cx0 + i * (cw + 12);
        const selected = build.selected === ['campfire', 'shelter', 'spikes'][i];
        ctx.fillStyle = selected ? 'rgba(255, 210, 62, 0.9)' : 'rgba(255,255,255,0.14)';
        roundRect(ctx, x, cy0, cw, ch, 10);
        ctx.fill();
        ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.4)';
        ctx.lineWidth = selected ? 3 : 1.5;
        roundRect(ctx, x, cy0, cw, ch, 10);
        ctx.stroke();
        ctx.fillStyle = selected ? '#1a1a1a' : '#ffffff';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`[${c.key}] ${c.name}`, x + 14, cy0 + 26);
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillText(c.cost, x + 14, cy0 + 48);
        ctx.fillStyle = selected ? '#3a2c00' : 'rgba(255,255,255,0.75)';
        ctx.fillText(c.note, x + 14, cy0 + 66);
      });
    }

    // Ghost preview of the build under the pointer.
    if (build.selected && build.mouse) {
      const r = build.selected === 'shelter' ? BUILD.shelter.radius : build.selected === 'campfire' ? BUILD.campfire.radius : BUILD.spikes.radius;
      const ok = distOk(state, build.mouse, r);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = ok ? '#ffd23e' : '#ff5a4e';
      ctx.beginPath();
      ctx.arc(build.mouse.x, build.mouse.y, r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, PLAYER.buildRange, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function distOk(state, at, r) {
    void r;
    if (dist2(at.x, at.y, state.player.x, state.player.y) > PLAYER.buildRange) return false;
    for (const s of [...state.fires, ...state.shelters, ...state.spikes]) {
      if (dist2(at.x, at.y, s.x, s.y) < 70) return false;
    }
    for (const node of [...state.trees, ...state.rocks, ...state.bushes]) {
      if (dist2(at.x, at.y, node.x, node.y) < 60) return false;
    }
    return true;
  }

  function dist2(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6, 12, 8, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = accent || '#ffd23e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, 310 + i * 34);
    });
  }

  function draw(state, screen, best, build, muted) {
    resize();
    const time = performance.now() / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e1a24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWorld(state, time);
    drawNight(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state, build, muted);
      if (build.mouse && screen === SCREEN_PLAY) {
        // The aim line: a faint arc shows where the axe will fall.
        const p = state.player;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.swingRange, p.dir - PLAYER.swingArc / 2, p.dir + PLAYER.swingArc / 2);
        ctx.stroke();
      }
    }
    if (screen === SCREEN_TITLE) {
      overlay('EMBERWOOD', [
        'Survive the Night',
        'Chop wood, pick berries, raise a fire — and live to see the dawn.',
        'WASD move  •  mouse aims  •  Space / click swings the axe',
        'E gather & feed the fire  •  Q eat berries  •  R eat meat',
        'B build: 1 campfire  2 shelter  3 spikes  •  P pause  •  M mute',
        '',
        'Survive 3 nights. The wolves come out when the sun goes down.',
      ]);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('Press SPACE or click to begin', FIELD.width / 2, 560);
      if (best > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText(`Best: survived ${best} night${best === 1 ? '' : 's'}`, FIELD.width / 2, 592);
      }
    } else if (screen === SCREEN_PAUSED) {
      overlay('Paused', ['Press P or Space to keep surviving.'], '#ffffff');
    } else if (screen === SCREEN_OVER) {
      overlay('The night claimed you.', [
        `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} — ${state.kills} wolves beaten, ${state.gathered} things gathered.`,
        'Press SPACE to try again.',
      ], '#ff5a4e');
    } else if (screen === SCREEN_WIN) {
      overlay('You survived!', [
        `Three nights in Emberwood, and dawn breaks on Day ${state.day}.`,
        `${state.kills} wolves beaten, ${state.gathered} things gathered, ${state.built} things built.`,
        'Press SPACE to keep surviving, or R to start over.',
      ]);
    }
  }

  return { draw, view };
}
