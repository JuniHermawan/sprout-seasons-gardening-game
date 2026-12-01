// Sprout Seasons — everything the player sees.
// One clear job: draw the garden. It reads world state and never changes it.
// The beds are the hero: wide, colourful, and readable at a glance, with the
// seed shop, the harvest shelf and the season calendar tucked to the sides.

import {
  COLS, CROP_BY_ID, CROPS, DAYS_PER_SEASON, LAYOUT, ROWS, SEASONS, VIEW_H, VIEW_W,
  dayInSeason, plotRect, seasonOf,
} from './config.js';
import { gardenSummary, isMature, stageOf } from './world.js';
import { isMuted } from './audio.js';

// Every clickable rect, in the same logical 1280x800 space input.js uses.
export function uiRects() {
  const seedRows = CROPS.map((_, i) => {
    const y = 108 + i * 66;
    return {
      row: { x: 10, y, w: 204, h: 60 },
      buy: { x: 178, y: y + 14, w: 28, h: 32 },
    };
  });
  return {
    muteBtn: { x: VIEW_W - 92, y: 12, w: 36, h: 40 },
    pauseBtn: { x: VIEW_W - 48, y: 12, w: 36, h: 40 },
    seedRows,
    waterTool: { x: 10, y: 516, w: 98, h: 46 },
    harvestTool: { x: 116, y: 516, w: 98, h: 46 },
    clearTool: { x: 10, y: 568, w: 98, h: 46 },
    well: { x: 116, y: 568, w: 98, h: 46 },
    endDay: { x: 1086, y: 300, w: 184, h: 48 },
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function drawLeaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// One plant, drawn procedurally so every crop is recognisable at every stage.
function drawPlant(ctx, plot, rect, time) {
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 16;
  const crop = CROP_BY_ID[plot.crop];
  const stage = stageOf(plot);
  const sway = Math.sin(time * 1.4 + rect.x * 0.05) * 2;
  ctx.strokeStyle = crop.leaf;
  ctx.fillStyle = crop.leaf;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  if (stage === 0) {
    drawLeaf(ctx, cx - 4, base - 4, 16, -0.5, crop.leaf);
    drawLeaf(ctx, cx + 4, base - 4, 16, Math.PI + 0.5, crop.leaf);
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.arc(cx, base - 2, 3, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const height = [0, 26, 44, 62, 78][stage];
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.quadraticCurveTo(cx + sway, base - height / 2, cx + sway * 1.6, base - height);
  ctx.stroke();
  drawLeaf(ctx, cx, base - height * 0.45, 22, -0.7, crop.leaf);
  drawLeaf(ctx, cx, base - height * 0.6, 22, Math.PI + 0.7, crop.leaf);
  if (stage >= 2) drawLeaf(ctx, cx, base - height * 0.8, 18, -1.2, crop.leaf);

  if (stage === 3) {
    // Buds: closed, crop-coloured, about to open.
    ctx.fillStyle = crop.color;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath(); ctx.arc(cx + dx + sway, base - height - 4, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (stage === 4) {
    // Mature: open bloom or fruit, unmistakable at a glance.
    ctx.fillStyle = crop.color;
    if (crop.id === 'sunpetal' || crop.id === 'moonberry') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(cx + sway + Math.cos(a) * 11, base - height - 4 + Math.sin(a) * 11, 7, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = crop.id === 'sunpetal' ? '#8a5a2b' : '#3d2b8f';
      ctx.beginPath(); ctx.arc(cx + sway, base - height - 4, 8, 0, Math.PI * 2); ctx.fill();
    } else {
      for (const [dx, dy, r] of [[-10, -6, 8], [8, -10, 7], [0, 2, 8]]) {
        ctx.beginPath(); ctx.arc(cx + dx + sway, base - height + dy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(cx - 12 + sway, base - height - 9, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // A ripe crop sparkles so the player never misses it.
    const tw = 0.5 + 0.5 * Math.sin(time * 3 + rect.y);
    ctx.fillStyle = `rgba(255, 255, 190, ${0.35 + 0.45 * tw})`;
    ctx.beginPath(); ctx.arc(cx + 16, base - height - 16, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWeeds(ctx, rect, time) {
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 14;
  ctx.strokeStyle = '#4e7d32';
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) {
    const x = cx + i * 12;
    const lean = Math.sin(time + i) * 3;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + lean, base - 16, x + lean * 2, base - 26 - Math.abs(i) * -2);
    ctx.stroke();
  }
  text(ctx, 'WEEDS', cx, rect.y + 16, 11, '#e8f5d0', 'center');
}

function drawPest(ctx, rect, time) {
  const cx = rect.x + rect.w - 22;
  const cy = rect.y + 24 + Math.sin(time * 5) * 2;
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.ellipse(cx, cy, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(cx - 4 + i * 4, cy + 4); ctx.lineTo(cx - 6 + i * 4, cy + 11); ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx - 3, cy - 2, 1.6, 0, Math.PI * 2); ctx.arc(cx + 3, cy - 2, 1.6, 0, Math.PI * 2); ctx.fill();
  text(ctx, '!', cx, cy - 12, 16, '#ff5252', 'center', '800');
}

function drawWateringCan(ctx, x, y, scale, tilt, drops) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(tilt);
  ctx.fillStyle = '#4aa3df';
  rr(ctx, -16, -12, 34, 24, 6); ctx.fill();
  ctx.fillStyle = '#2f7fb8';
  ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(38, -14); ctx.lineTo(38, 2); ctx.lineTo(18, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7cc4ef';
  ctx.beginPath(); ctx.arc(38, -16, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2f7fb8';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-16, 0, 12, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  if (drops) {
    ctx.fillStyle = 'rgba(120,190,255,0.9)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(42 + i * 4, 8 + i * 7, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawSun(ctx, x, y, r) {
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd93b';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4));
    ctx.lineTo(x + Math.cos(a) * (r + 11), y + Math.sin(a) * (r + 11));
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 10 * s, 0, Math.PI * 2);
  ctx.arc(x + 11 * s, y - 4 * s, 9 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 10 * s, y - 2 * s, 42 * s, 10 * s);
}

function drawRainDrops(ctx, time) {
  ctx.strokeStyle = 'rgba(140,190,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = (i * 97 + time * 160) % VIEW_W;
    const y = (i * 173 + time * 420) % VIEW_H;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); ctx.stroke();
  }
}

function drawCalendar(ctx, world) {
  const x0 = 330;
  const y0 = 20;
  const cw = 13;
  const ch = 22;
  SEASONS.forEach((season, si) => {
    const sx = x0 + si * 10 * (cw + 1);
    text(ctx, season.name.slice(0, 3).toUpperCase(), sx + 5 * (cw + 1) - 6, y0 - 4, 9, season.color, 'center', '800');
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const day = si * DAYS_PER_SEASON + d + 1;
      const x = sx + d * (cw + 1);
      ctx.fillStyle = day < world.day ? season.color : '#e8e2d4';
      if (day === world.day) ctx.fillStyle = '#ffffff';
      rr(ctx, x, y0, cw, ch, 3);
      ctx.fill();
      if (day === world.day) {
        ctx.strokeStyle = '#33302a';
        ctx.lineWidth = 2;
        rr(ctx, x, y0, cw, ch, 3);
        ctx.stroke();
      }
    }
  });
  text(ctx, `Day ${world.day} of 40`, x0, y0 + ch + 16, 12, '#5b5344', 'left', '700');
}

function drawSeedRow(ctx, world, i, rects) {
  const crop = CROPS[i];
  const row = rects.seedRows[i].row;
  const selected = world.tool === crop.id;
  ctx.fillStyle = selected ? '#fff3c4' : '#fdf8ec';
  rr(ctx, row.x, row.y, row.w, row.h, 8); ctx.fill();
  if (selected) { ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 2.5; rr(ctx, row.x, row.y, row.w, row.h, 8); ctx.stroke(); }
  ctx.fillStyle = crop.color;
  ctx.beginPath(); ctx.arc(row.x + 18, row.y + 22, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(row.x + 15, row.y + 19, 2.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, crop.name, row.x + 34, row.y + 20, 13, '#33302a');
  const count = world.seeds[crop.id] ?? 0;
  text(ctx, `Seeds: ${count}  •  ${crop.growDays}d  •  buy ${crop.seedCost}c`, row.x + 34, row.y + 38, 11, '#6d6350');
  text(ctx, crop.favorite === seasonOf(world.day).name ? `★ ${crop.favorite} favourite` : `${crop.favorite} crop`, row.x + 34, row.y + 53, 10, crop.favorite === seasonOf(world.day).name ? '#c07f00' : '#9a8f78');
  const buy = rects.seedRows[i].buy;
  ctx.fillStyle = world.coins >= crop.seedCost ? '#4caf50' : '#bdb5a4';
  rr(ctx, buy.x, buy.y, buy.w, buy.h, 6); ctx.fill();
  text(ctx, '+', buy.x + buy.w / 2, buy.y + 23, 18, '#ffffff', 'center', '800');
}

function drawToolButton(ctx, label, sub, rect, active, disabled) {
  ctx.fillStyle = active ? '#ffe082' : disabled ? '#e5ddcb' : '#fdf8ec';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 8); ctx.fill();
  if (active) { ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 2.5; rr(ctx, rect.x, rect.y, rect.w, rect.h, 8); ctx.stroke(); }
  text(ctx, label, rect.x + rect.w / 2, rect.y + 20, 13, '#33302a', 'center', '700');
  text(ctx, sub, rect.x + rect.w / 2, rect.y + 37, 10, '#6d6350', 'center');
}

function drawModal(ctx, title, lines, foot) {
  ctx.fillStyle = 'rgba(30, 40, 25, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 560;
  const h = 130 + lines.length * 30;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = '#fffdf4';
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 16); ctx.stroke();
  text(ctx, title, VIEW_W / 2, y + 48, 28, '#33302a', 'center', '800');
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, y + 92 + i * 30, 16, '#5b5344', 'center'));
  text(ctx, foot, VIEW_W / 2, y + h - 24, 13, '#9a8f78', 'center');
}

export function render(ctx, game) {
  const { world, time } = game;
  const season = seasonOf(world.day);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, season.sky[0]);
  sky.addColorStop(1, season.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (world.weather === 'rainy' && game.screen === 'play') drawRainDrops(ctx, time);

  // ---- Top bar -------------------------------------------------------------
  ctx.fillStyle = 'rgba(255, 253, 244, 0.92)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = '#e8a13a';
  ctx.fillRect(0, 64, VIEW_W, 3);
  drawLeaf(ctx, 28, 40, 20, -0.6, '#4caf50');
  drawLeaf(ctx, 30, 40, 20, Math.PI + 0.6, '#66bb6a');
  text(ctx, 'Sprout Seasons', 48, 40, 24, '#33302a', 'left', '800');
  drawCalendar(ctx, world);
  // Coins.
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath(); ctx.arc(VIEW_W - 168, 32, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c07f00'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(VIEW_W - 168, 32, 13, 0, Math.PI * 2); ctx.stroke();
  text(ctx, '¢', VIEW_W - 168, 37, 14, '#8a5a00', 'center', '800');
  text(ctx, `${world.coins}`, VIEW_W - 148, 38, 20, '#33302a', 'left', '800');
  const rects = uiRects();
  // Sound + pause buttons, drawn as shapes (font glyphs are unreliable here).
  ctx.fillStyle = '#fdf8ec';
  rr(ctx, rects.muteBtn.x, rects.muteBtn.y, 36, 40, 8); ctx.fill();
  const mx = rects.muteBtn.x + 18;
  const my = rects.muteBtn.y + 20;
  ctx.fillStyle = isMuted() ? '#b0a892' : '#33302a';
  ctx.beginPath();
  ctx.moveTo(mx - 8, my - 3); ctx.lineTo(mx - 8, my + 4); ctx.lineTo(mx - 2, my + 7);
  ctx.lineTo(mx - 2, my - 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = isMuted() ? '#b0a892' : '#33302a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mx + 3, my + 1, 6, -1.1, 1.1); ctx.stroke();
  if (isMuted()) {
    ctx.beginPath(); ctx.moveTo(mx - 9, my - 9); ctx.lineTo(mx + 11, my + 10); ctx.stroke();
  }
  ctx.fillStyle = '#fdf8ec';
  rr(ctx, rects.pauseBtn.x, rects.pauseBtn.y, 36, 40, 8); ctx.fill();
  ctx.fillStyle = '#33302a';
  if (game.paused) {
    ctx.beginPath(); ctx.moveTo(rects.pauseBtn.x + 12, rects.pauseBtn.y + 11); ctx.lineTo(rects.pauseBtn.x + 12, rects.pauseBtn.y + 29); ctx.lineTo(rects.pauseBtn.x + 27, rects.pauseBtn.y + 20); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(rects.pauseBtn.x + 12, rects.pauseBtn.y + 11, 5, 18);
    ctx.fillRect(rects.pauseBtn.x + 20, rects.pauseBtn.y + 11, 5, 18);
  }

  // ---- Left panel: seed shop, tools, well, gardener ------------------------
  ctx.fillStyle = 'rgba(255, 253, 244, 0.9)';
  ctx.fillRect(0, 67, 224, VIEW_H - 67);
  text(ctx, 'SEED SHOP', 12, 96, 13, '#8a7a5c', 'left', '800');
  text(ctx, 'Click a row to plant it. + buys one.', 12, 108, 9, '#9a8f78');
  CROPS.forEach((_, i) => drawSeedRow(ctx, world, i, rects));
  text(ctx, 'TOOLS  (W / H / C)', 12, 512, 13, '#8a7a5c', 'left', '800');
  drawToolButton(ctx, 'Watering can', `${world.canWater}/${10} pours (W)`, rects.waterTool, world.tool === 'water', false);
  drawToolButton(ctx, 'Harvest hand', 'Pick ripe crops (H)', rects.harvestTool, world.tool === 'harvest', false);
  drawToolButton(ctx, 'Clear weeds', 'Weeds & aphids (C)', rects.clearTool, world.tool === 'clear', false);
  drawToolButton(ctx, 'Well', 'Refill the can (R)', rects.well, false, world.canWater >= 10);
  // The gardener, can in hand whenever watering is the active tool.
  const gx = 112;
  const gy = 700;
  ctx.fillStyle = '#5d4037';
  ctx.beginPath(); ctx.arc(gx, gy - 52, 14, 0, Math.PI * 2); ctx.fill(); // head
  ctx.fillStyle = '#e8a13a';
  ctx.beginPath(); ctx.arc(gx, gy - 58, 15, Math.PI, 0); ctx.fill(); // straw hat
  ctx.fillRect(gx - 18, gy - 58, 36, 4);
  ctx.fillStyle = '#4caf50';
  rr(ctx, gx - 14, gy - 38, 28, 40, 8); ctx.fill(); // apron body
  if (world.tool === 'water') drawWateringCan(ctx, gx + 30, gy - 18, 0.9, -0.35, true);
  else {
    ctx.fillStyle = '#8d6e63';
    rr(ctx, gx + 14, gy - 26, 22, 8, 4); ctx.fill();
  }
  text(ctx, world.tool === 'water' ? 'Can in hand — go water!' : 'Your gardener', gx, gy + 22, 11, '#6d6350', 'center');

  // ---- Garden beds ----------------------------------------------------------
  const summary = gardenSummary(world);
  text(ctx, `${season.name}  •  Day ${world.day}  •  ${world.weather === 'sunny' ? 'Sunny' : world.weather === 'rainy' ? 'Rainy' : 'Cloudy'}`, LAYOUT.garden.x, LAYOUT.garden.y - 12, 14, '#4a4234', 'left', '700');
  text(ctx, `${summary.ripe} ripe  •  ${summary.growing} growing  •  ${summary.thirsty} thirsty`, LAYOUT.garden.x + LAYOUT.garden.w, LAYOUT.garden.y - 12, 13, '#6d6350', 'right');
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const index = row * COLS + col;
      const plot = world.plots[index];
      const r = plotRect(col, row);
      const damp = plot.moisture / 100;
      ctx.fillStyle = plot.moisture >= 25 ? `rgb(${Math.round(122 - damp * 40)}, ${Math.round(82 - damp * 25)}, ${Math.round(48 - damp * 10)})` : '#8a6a45';
      rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(60, 40, 20, 0.35)';
      ctx.lineWidth = 2;
      rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke();
      // Furrows.
      ctx.strokeStyle = 'rgba(60, 40, 20, 0.22)';
      ctx.lineWidth = 3;
      for (let f = 1; f <= 3; f++) {
        const fy = r.y + (r.h / 4) * f;
        ctx.beginPath(); ctx.moveTo(r.x + 8, fy); ctx.lineTo(r.x + r.w - 8, fy); ctx.stroke();
      }
      if (plot.crop) drawPlant(ctx, plot, r, time);
      if (plot.weed) drawWeeds(ctx, r, time);
      if (plot.pest) drawPest(ctx, r, time);
      if (plot.crop && plot.moisture < 25 && !isMature(plot)) {
        // A thirsty crop shows a droplet so the player never misses it.
        ctx.fillStyle = 'rgba(120,190,255,0.95)';
        ctx.beginPath();
        ctx.arc(r.x + r.w - 16, r.y + 14, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(r.x + r.w - 16, r.y + 6);
        ctx.lineTo(r.x + r.w - 11, r.y + 13);
        ctx.lineTo(r.x + r.w - 21, r.y + 13);
        ctx.closePath();
        ctx.fill();
      }
      if (game.hoverPlot === index) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12); ctx.stroke();
      }
    }
  }
  // Watering-can cursor follows the pointer while the can is the active tool.
  if (game.screen === 'play' && world.tool === 'water' && game.hoverPoint && game.hoverPlot >= 0) {
    drawWateringCan(ctx, game.hoverPoint.x, game.hoverPoint.y - 8, 1, -0.3, true);
  }

  // ---- Right panel: day, weather, harvest shelf, score ---------------------
  ctx.fillStyle = 'rgba(255, 253, 244, 0.9)';
  ctx.fillRect(1076, 67, 204, VIEW_H - 67);
  text(ctx, `DAY ${world.day}`, 1180, 104, 26, '#33302a', 'center', '800');
  text(ctx, `${season.name} • Day ${dayInSeason(world.day)} of ${DAYS_PER_SEASON}`, 1180, 124, 12, '#6d6350', 'center');
  if (world.weather === 'sunny') drawSun(ctx, 1180, 158, 16);
  if (world.weather === 'cloudy') drawCloud(ctx, 1168, 158, 1.1);
  if (world.weather === 'rainy') { drawCloud(ctx, 1168, 152, 1.1); drawRainDrops(ctx, time); }
  text(ctx, world.weather === 'sunny' ? 'Sunny' : world.weather === 'rainy' ? 'Rainy — free water!' : 'Cloudy', 1180, 190, 13, '#5b5344', 'center', '700');
  // Day timer.
  const frac = game.dayFrac;
  ctx.fillStyle = '#e5ddcb';
  rr(ctx, 1092, 204, 168, 10, 5); ctx.fill();
  ctx.fillStyle = '#e8a13a';
  rr(ctx, 1092, 204, 168 * Math.max(0, frac), 10, 5); ctx.fill();
  text(ctx, game.paused ? 'Paused (P)' : `${Math.ceil(frac * 75)}s left in the day`, 1180, 232, 11, '#6d6350', 'center');
  const end = rects.endDay;
  ctx.fillStyle = '#e8a13a';
  rr(ctx, end.x, end.y, end.w, end.h, 10); ctx.fill();
  text(ctx, 'End Day  (Space)', end.x + end.w / 2, end.y + 30, 15, '#ffffff', 'center', '800');
  text(ctx, 'HARVEST SHELF', 1092, 378, 13, '#8a7a5c', 'left', '800');
  let hy = 400;
  for (const crop of CROPS) {
    const n = world.harvest[crop.id] ?? 0;
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.arc(1104, hy - 4, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${crop.short}: ${n}`, 1118, hy, 13, '#33302a');
    text(ctx, `${crop.sellPrice}c`, 1248, hy, 11, '#9a8f78', 'right');
    hy += 26;
  }
  text(ctx, 'SCORE', 1092, 590, 13, '#8a7a5c', 'left', '800');
  text(ctx, `Earned: ${world.stats.earned} coins`, 1092, 614, 14, '#33302a');
  text(ctx, `Harvested: ${world.stats.harvested}`, 1092, 636, 14, '#33302a');
  text(ctx, `Planted: ${world.stats.planted}`, 1092, 658, 14, '#33302a');
  text(ctx, '1–6 seeds • W water • H harvest', 1092, 700, 10, '#9a8f78');
  text(ctx, 'R refill • Space end day • M mute', 1092, 716, 10, '#9a8f78');
  text(ctx, 'Click a bed to use the tool.', 1092, 732, 10, '#9a8f78');

  // ---- Message bar ----------------------------------------------------------
  ctx.fillStyle = 'rgba(255, 253, 244, 0.92)';
  rr(ctx, LAYOUT.messageBar.x, LAYOUT.messageBar.y, LAYOUT.messageBar.w, LAYOUT.messageBar.h, 10); ctx.fill();
  const label = game.hoverPlot >= 0 && game.screen === 'play'
    ? (() => {
      const p = world.plots[game.hoverPlot];
      if (!p) return '';
      if (p.weed) return ' — Weeds! Clear them first.';
      if (!p.crop) return ' — Empty bed. Plant a seed.';
      const c = CROP_BY_ID[p.crop];
      if (p.pest) return ` — ${c.name} has aphids! Click to shoo.`;
      if (isMature(p)) return ` — ${c.name} is ripe! Harvest it.`;
      return ` — ${c.name}, stage ${stageOf(p)} of 4, ${Math.round(p.growth * 100)}% grown, moisture ${Math.round(p.moisture)}.`;
    })()
    : '';
  text(ctx, world.message + label, LAYOUT.messageBar.x + 14, LAYOUT.messageBar.y + 32, 14, '#4a4234');

  // ---- Screens --------------------------------------------------------------
  if (game.screen === 'title') {
    ctx.fillStyle = 'rgba(30, 40, 25, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 640;
    const h = 470;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;
    ctx.fillStyle = '#fffdf4';
    rr(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 3;
    rr(ctx, x, y, w, h, 20); ctx.stroke();
    drawLeaf(ctx, VIEW_W / 2 - 40, y + 78, 34, -0.6, '#4caf50');
    drawLeaf(ctx, VIEW_W / 2 + 40, y + 78, 34, Math.PI + 0.6, '#66bb6a');
    ctx.fillStyle = '#e8a13a';
    ctx.beginPath(); ctx.arc(VIEW_W / 2, y + 66, 12, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'Sprout Seasons', VIEW_W / 2, y + 130, 44, '#33302a', 'center', '800');
    text(ctx, 'A year in the garden: four seasons, six crops, one watering can.', VIEW_W / 2, y + 168, 15, '#5b5344', 'center');
    const how = [
      'Pick a seed on the left, click a bed to plant it.',
      'Water it — crops only grow in damp soil, and damp soil carries to tomorrow.',
      'Harvest when ripe. Favourites pay double in their own season.',
      'Shoo aphids, clear weeds, mind the rain. 40 days, then the year is scored.',
    ];
    how.forEach((line, i) => text(ctx, `•  ${line}`, VIEW_W / 2, y + 212 + i * 28, 14, '#4a4234', 'center'));
    text(ctx, 'Click or press Enter to start digging', VIEW_W / 2, y + 352, 17, '#c07f00', 'center', '800');
    text(ctx, 'Mouse, touch, or keys 1–6, W, H, C, R, Space', VIEW_W / 2, y + 382, 12, '#9a8f78', 'center');
    text(ctx, 'An original game — no borrowed art, names, or music.', VIEW_W / 2, y + 420, 11, '#9a8f78', 'center');
  }

  if (game.screen === 'dayend' && game.daySummary) {
    const s = game.daySummary;
    drawModal(ctx, `Day ${s.day} done`, [
      `Harvested ${s.harvested.count} crops for ${s.harvested.coins} coins today.`,
      `Total earned so far: ${world.stats.earned} coins.`,
      `Tomorrow: ${seasonOf(world.day).name}, Day ${dayInSeason(world.day)} — ${world.weather === 'rainy' ? 'rain is coming, free water!' : world.weather}.`,
      `${summary.ripe} ripe crops wait in the beds — harvest before they wilt!`,
    ], 'Click or press Space to keep gardening');
  }

  if (game.screen === 'yearend') {
    const stars = '★'.repeat(game.stars) + '☆'.repeat(3 - game.stars);
    drawModal(ctx, 'The year is complete!', [
      `${stars}`,
      `You earned ${world.stats.earned} coins across 40 days.`,
      `${world.stats.harvested} crops harvested, ${world.stats.planted} planted,`,
      `${world.stats.pestsShooed} aphid attacks stopped, ${world.stats.weedsCleared} weed patches cleared.`,
      game.stars === 3 ? 'A legendary harvest — the garden sings your name!'
        : game.stars === 2 ? 'A fine year’s work. The soil remembers.'
        : game.stars === 1 ? 'A humble harvest. Next year will be greener.'
        : 'The garden was patient. Try planting earlier next year!',
    ], 'Click or press Enter to plant a new year');
  }

  if (game.paused && game.screen === 'play') {
    ctx.fillStyle = 'rgba(30, 40, 25, 0.4)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'Paused — press P to continue', VIEW_W / 2, VIEW_H / 2, 28, '#ffffff', 'center', '800');
  }
}
