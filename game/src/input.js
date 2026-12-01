// Sprout Seasons — keyboard, mouse and touch input.
// One clear job: turn pointer and key presses into game verbs. It owns no
// rules (world.js does) and draws nothing (render.js does); it only decides
// what the player meant and calls the right verb.

import { CROPS, plotAt } from './config.js';
import { uiRects } from './render.js';
import { applyTool, buySeed, refillCan } from './world.js';
import { setMuted, isMuted, sfx } from './audio.js';

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * 1280,
    y: ((clientY - rect.top) / rect.height) * 800,
  };
}

// `game` is the live object main.js owns: { world, screen, endDay(), dismissModal(),
// start(), togglePause(), setTool(), hoverPlot }. Input only talks to it.
export function attachInput(canvas, game) {
  const onPoint = (clientX, clientY) => {
    const { x, y } = toLogical(canvas, clientX, clientY);
    const rects = uiRects();

    if (game.screen === 'title') { game.start(); return; }
    if (game.screen === 'dayend' || game.screen === 'yearend') { game.dismissModal(); return; }
    if (game.screen !== 'play') return;

    // Mute + pause live in the top bar.
    if (inside(rects.muteBtn, x, y)) { setMuted(!isMuted()); return; }
    if (inside(rects.pauseBtn, x, y)) { game.togglePause(); return; }

    // Seed shop: a row selects that seed; its + button buys one more.
    for (let i = 0; i < CROPS.length; i++) {
      const row = rects.seedRows[i];
      if (inside(row.buy, x, y)) {
        const r = buySeed(game.world, CROPS[i].id);
        if (r.ok) sfx.coin(); else sfx.error();
        return;
      }
      if (inside(row.row, x, y)) {
        game.setTool(CROPS[i].id);
        sfx.plant();
        return;
      }
    }

    // Tool buttons and the well.
    if (inside(rects.waterTool, x, y)) { game.setTool('water'); return; }
    if (inside(rects.harvestTool, x, y)) { game.setTool('harvest'); return; }
    if (inside(rects.clearTool, x, y)) { game.setTool('clear'); return; }
    if (inside(rects.well, x, y)) {
      const r = refillCan(game.world);
      if (r.ok) sfx.water(); else sfx.error();
      return;
    }
    if (inside(rects.endDay, x, y)) { game.endDay(); return; }

    // The garden beds themselves.
    const plotIndex = plotAt(x, y);
    if (plotIndex >= 0) {
      const before = game.world.plots[plotIndex].crop;
      const result = applyTool(game.world, plotIndex);
      if (result.ok) {
        if (game.world.tool === 'water') sfx.water();
        else if (result.coins) { sfx.harvest(); sfx.coin(); }
        else if (before === null && game.world.plots[plotIndex].crop) sfx.plant();
        else sfx.shoo();
      } else if (result.why) {
        sfx.error();
      }
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    onPoint(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = toLogical(canvas, e.clientX, e.clientY);
    game.hoverPlot = plotAt(x, y);
    game.hoverPoint = { x, y };
  });
  canvas.addEventListener('pointerleave', () => {
    game.hoverPlot = -1;
    game.hoverPoint = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (game.screen === 'title' && (k === ' ' || k === 'enter')) { game.start(); return; }
    if ((game.screen === 'dayend' || game.screen === 'yearend') && (k === ' ' || k === 'enter' || k === 'escape')) {
      game.dismissModal();
      return;
    }
    if (game.screen !== 'play') return;
    if (k >= '1' && k <= '6') { game.setTool(CROPS[Number(k) - 1].id); return; }
    if (k === 'w') { game.setTool('water'); return; }
    if (k === 'h') { game.setTool('harvest'); return; }
    if (k === 'c') { game.setTool('clear'); return; }
    if (k === 'r') { const r = refillCan(game.world); if (r.ok) sfx.water(); else sfx.error(); return; }
    if (k === ' ') { e.preventDefault(); game.endDay(); return; }
    if (k === 'p') { game.togglePause(); return; }
    if (k === 'm') { setMuted(!isMuted()); return; }
    if (k === 'escape') { game.toTitle(); }
  });
}
