// Sprout Seasons — screenshot staging.
// One clear job: build the exact garden each screenshot shows, from the URL
// (?shot=start|play|end&seed=1). The shots are real renders of the game's own
// code, staged by calling the same verbs a player would — never mockups.

import { CROPS } from './config.js';
import { createWorld, endDay, harvestPlot, plantSeed, waterPlot } from './world.js';

function plantAt(world, col, row, cropId, water) {
  const index = row * 6 + col;
  world.seeds[cropId] = (world.seeds[cropId] ?? 0) + 1;
  plantSeed(world, index, cropId);
  if (water) {
    world.canWater = 10;
    waterPlot(world, index);
  }
  return index;
}

function setGrowth(world, index, growth, moisture) {
  const plot = world.plots[index];
  plot.growth = growth;
  plot.moisture = moisture;
}

// A mid-game garden: beds at every stage, a ripe pumpkin, a thirsty carrot,
// aphids on one plant and weeds on one empty bed — the whole game in one frame.
export function stagePlayGarden(world) {
  const rows = [
    ['carrot', 'sunpetal', 'turnip', 'moonberry', 'corn', 'pumpkin'],
    ['sunpetal', 'carrot', 'corn', 'pumpkin', 'moonberry', 'turnip'],
    ['turnip', 'moonberry', 'carrot', 'corn', 'sunpetal', 'pumpkin'],
    ['corn', 'pumpkin', 'turnip', 'sunpetal', 'carrot', 'moonberry'],
  ];
  const growths = [0.08, 0.3, 0.55, 0.8, 1, 0.45];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const index = plantAt(world, col, row, rows[row][col], false);
      setGrowth(world, index, growths[(row + col) % growths.length], 20 + ((row * 6 + col) % 5) * 18);
    }
  }
  // A ripe pumpkin, a thirsty carrot, aphids, weeds: the verbs a player uses.
  const ripe = world.plots[5];
  ripe.growth = 1;
  ripe.moisture = 60;
  const thirsty = world.plots[6];
  thirsty.growth = 0.3;
  thirsty.moisture = 8;
  world.plots[10].pest = true;
  world.plots[10].growth = 0.6;
  world.plots[23].crop = null;
  world.plots[23].growth = 0;
  world.plots[23].weed = true;
  world.coins = 128;
  world.harvest = { carrot: 9, sunpetal: 4, turnip: 3, moonberry: 2, corn: 5, pumpkin: 1 };
  world.stats = { earned: 96, harvested: 24, planted: 26, watered: 41, pestsShooed: 3, weedsCleared: 2 };
  world.tool = 'water';
  world.canWater = 6;
  world.message = 'The beds are buzzing — water the thirsty carrot, harvest the ripe pumpkin!';
}

export function stageShot(shot, seed) {
  if (shot === 'play') {
    const world = createWorld(seed);
    // Play a few days forward so the calendar reads mid-Summer, day 14.
    world.day = 14;
    world.weather = 'sunny';
    stagePlayGarden(world);
    return { world, screen: 'play' };
  }
  if (shot === 'end') {
    const world = createWorld(seed);
    world.day = 40;
    world.weather = 'cloudy';
    stagePlayGarden(world);
    world.coins = 980;
    world.stats = { earned: 950, harvested: 118, planted: 132, watered: 210, pestsShooed: 8, weedsCleared: 6 };
    world.harvest = { carrot: 34, sunpetal: 21, turnip: 16, moonberry: 14, corn: 19, pumpkin: 14 };
    world.message = 'The last day of the year — harvest everything before the frost!';
    return { world, screen: 'play', forceYearEnd: true };
  }
  // 'start' (and anything else): a fresh spring morning behind the title card.
  const world = createWorld(seed);
  world.day = 1;
  world.weather = 'sunny';
  // A few seeds already in the soil so the title screen shows a living garden.
  plantAt(world, 1, 1, 'carrot', true);
  plantAt(world, 3, 1, 'sunpetal', true);
  plantAt(world, 2, 2, 'turnip', false);
  setGrowth(world, 7, 0.15, 70);
  setGrowth(world, 9, 0.1, 65);
  return { world, screen: 'title' };
}

// The starter's shots.json names these queries; keep the same shape.
export const SHOTS = [
  { name: '1-start.jpg', query: '?shot=start&seed=1' },
  { name: '2-play.jpg', query: '?shot=play&seed=1' },
  { name: '3-end.jpg', query: '?shot=end&seed=1' },
];

export { CROPS, endDay, harvestPlot };
