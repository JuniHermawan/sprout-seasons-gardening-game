// Sprout Seasons — the garden itself: state and rules.
// One clear job: everything that happens in the soil. Planting, watering,
// growth, harvest, pests, weeds, weather, seasons and the end of each day.
// The renderer only draws this state; the input layer only calls these verbs.

import {
  CAN_CAPACITY, COLS, CROP_BY_ID, CROPS, DAYS_PER_SEASON, PEST_CHANCE_PER_CROP,
  PLOTS, ROWS, SEASONS, START_COINS, START_SEEDS, WATER_PER_POUR, WEATHER,
  WEED_CHANCE_PER_EMPTY, WITHER_DAYS, MOISTURE_DECAY, MOISTURE_NEED, seasonFactor, seasonOf,
} from './config.js';
import { makeRng } from './random.js';

export function emptyPlot() {
  return { crop: null, growth: 0, moisture: 0, weed: false, pest: false, matureDays: 0 };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    day: 1,
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    harvest: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    plots: Array.from({ length: PLOTS }, () => emptyPlot()),
    canWater: CAN_CAPACITY,
    weather: 'sunny',
    tool: 'water', // 'water' | 'harvest' | 'clear' | seed id
    stats: { earned: 0, harvested: 0, planted: 0, watered: 0, pestsShooed: 0, weedsCleared: 0 },
    message: 'Welcome to Sprout Seasons! Pick a seed, plant it, and keep it watered.',
    lastHarvest: null, // { name, count, coins } shown in the day summary
    dayHarvest: { count: 0, coins: 0 },
  };
}

export function cropOf(plot) {
  return plot.crop ? CROP_BY_ID[plot.crop] : null;
}

export function stageOf(plot) {
  if (!plot.crop) return -1;
  if (plot.growth >= 1) return 4; // mature
  return Math.min(3, Math.floor(plot.growth * 4));
}

export function isMature(plot) {
  return plot.crop !== null && plot.growth >= 1;
}

export function plotLabel(plot) {
  if (plot.weed) return 'Weeds! Clear them first.';
  if (!plot.crop) return 'Empty bed — plant a seed.';
  const crop = cropOf(plot);
  if (plot.pest) return `${crop.name} has aphids! Click the bug to shoo it.`;
  if (isMature(plot)) return `${crop.name} is ripe — harvest it!`;
  return `${crop.name}: stage ${stageOf(plot)} of 4, ${Math.round(plot.growth * 100)}% grown.`;
}

function setMessage(world, text) {
  world.message = text;
}

// --- Verbs the player calls -------------------------------------------------

export function plantSeed(world, index, cropId) {
  const plot = world.plots[index];
  const crop = CROP_BY_ID[cropId];
  if (!crop) return { ok: false, why: 'Pick a seed first.' };
  if (!plot) return { ok: false, why: 'No bed there.' };
  if (plot.weed) return { ok: false, why: 'Weeds block this bed — clear them first.' };
  if (plot.crop) return { ok: false, why: 'Something already grows here.' };
  if ((world.seeds[cropId] ?? 0) <= 0) return { ok: false, why: `No ${crop.name} seeds left — buy more.` };
  world.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.growth = 0;
  plot.moisture = Math.max(plot.moisture, 20);
  plot.matureDays = 0;
  world.stats.planted += 1;
  setMessage(world, `Planted ${crop.name}. Water it so it can grow!`);
  return { ok: true };
}

export function waterPlot(world, index) {
  const plot = world.plots[index];
  if (!plot) return { ok: false, why: 'No bed there.' };
  if (world.canWater <= 0) return { ok: false, why: 'The can is empty — refill at the well (R).' };
  if (plot.moisture >= 100) return { ok: false, why: 'This bed is soaked already.' };
  world.canWater -= 1;
  plot.moisture = Math.min(100, plot.moisture + WATER_PER_POUR);
  world.stats.watered += 1;
  if (plot.crop) setMessage(world, `Watered the ${cropOf(plot).name}.`);
  else setMessage(world, 'Watered the bare soil — plant something here!');
  return { ok: true };
}

export function harvestPlot(world, index) {
  const plot = world.plots[index];
  if (!plot || !plot.crop) return { ok: false, why: 'Nothing to harvest here.' };
  if (!isMature(plot)) return { ok: false, why: 'Not ripe yet — keep watering.' };
  const crop = cropOf(plot);
  const bonus = seasonOf(world.day).name === crop.favorite ? 1 : 0;
  const count = world.rng.int(crop.yieldMin, crop.yieldMax) + bonus;
  const coins = count * crop.sellPrice;
  world.harvest[crop.id] += count;
  world.coins += coins;
  world.stats.earned += coins;
  world.stats.harvested += count;
  world.dayHarvest.count += count;
  world.dayHarvest.coins += coins;
  world.lastHarvest = { name: crop.name, count, coins };
  world.plots[index] = emptyPlot();
  world.plots[index].moisture = 30; // harvested soil stays a little damp
  setMessage(world, `Harvested ${count} ${crop.name} for ${coins} coins!`);
  return { ok: true, count, coins };
}

export function clearPlot(world, index) {
  const plot = world.plots[index];
  if (!plot) return { ok: false, why: 'No bed there.' };
  if (plot.weed) {
    plot.weed = false;
    world.stats.weedsCleared += 1;
    setMessage(world, 'Weeds cleared. The bed is ready to plant.');
    return { ok: true };
  }
  if (plot.pest) {
    plot.pest = false;
    world.stats.pestsShooed += 1;
    setMessage(world, 'Aphids shooed away! The crop can breathe again.');
    return { ok: true };
  }
  return { ok: false, why: 'Nothing to clear here.' };
}

export function refillCan(world) {
  if (world.canWater >= CAN_CAPACITY) return { ok: false, why: 'The can is already full.' };
  world.canWater = CAN_CAPACITY;
  setMessage(world, 'Watering can refilled at the well.');
  return { ok: true };
}

export function buySeed(world, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return { ok: false, why: 'Unknown seed.' };
  if (world.coins < crop.seedCost) return { ok: false, why: `A ${crop.name} seed costs ${crop.seedCost} coins.` };
  world.coins -= crop.seedCost;
  world.seeds[cropId] = (world.seeds[cropId] ?? 0) + 1;
  setMessage(world, `Bought 1 ${crop.name} seed for ${crop.seedCost} coins.`);
  return { ok: true };
}

export function applyTool(world, index) {
  const plot = world.plots[index];
  if (!plot) return { ok: false, why: '' };
  // Pests and weeds always win the click: shoo or clear first.
  if (plot.pest || plot.weed) return clearPlot(world, index);
  if (world.tool === 'water') return waterPlot(world, index);
  if (world.tool === 'harvest') return harvestPlot(world, index);
  if (world.tool === 'clear') return clearPlot(world, index);
  return plantSeed(world, index, world.tool); // tool is a seed id
}

// --- The day turns ----------------------------------------------------------

function rollWeather(world) {
  const roll = world.rng.next();
  if (roll < WEATHER.sunny.chance) return 'sunny';
  if (roll < WEATHER.sunny.chance + WEATHER.cloudy.chance) return 'cloudy';
  return 'rainy';
}

export function endDay(world) {
  const summary = { day: world.day, weather: world.weather, harvested: { ...world.dayHarvest } };
  world.dayHarvest = { count: 0, coins: 0 };
  world.lastHarvest = null;

  // Growth happens overnight: a crop only grows while its soil is damp, and
  // the season decides the pace — favourites sprint, winter slows everyone
  // but the turnip. Rain waters every bed for free.
  const nextWeather = rollWeather(world);
  for (const plot of world.plots) {
    if (nextWeather === 'rainy') plot.moisture = Math.min(100, plot.moisture + 40);
    if (plot.crop) {
      if (plot.pest) {
        // Aphids eat a day of growth while they sit on the crop.
        plot.growth = Math.max(0, plot.growth - 1 / CROP_BY_ID[plot.crop].growDays);
      } else if (plot.moisture >= MOISTURE_NEED) {
        const crop = CROP_BY_ID[plot.crop];
        plot.growth = Math.min(1, plot.growth + (1 / crop.growDays) * seasonFactor(crop, world.day));
      }
      if (isMature(plot)) {
        plot.matureDays += 1;
        if (plot.matureDays > WITHER_DAYS) {
          // Left too long, the crop wilts and the bed goes weedy.
          plot.crop = null;
          plot.growth = 0;
          plot.matureDays = 0;
          plot.weed = true;
        }
      }
    }
    plot.moisture = Math.max(0, plot.moisture - MOISTURE_DECAY);
  }

  // New troubles arrive with the morning.
  for (const plot of world.plots) {
    if (plot.crop && !plot.pest && !isMature(plot) && world.rng.chance(PEST_CHANCE_PER_CROP)) plot.pest = true;
    else if (!plot.crop && !plot.weed && world.rng.chance(WEED_CHANCE_PER_EMPTY)) plot.weed = true;
  }

  world.day += 1;
  world.weather = nextWeather;
  world.canWater = CAN_CAPACITY; // a new morning, a full can
  const season = seasonOf(world.day);
  setMessage(
    world,
    world.day > SEASONS.length * DAYS_PER_SEASON
      ? 'The year is done — see how your garden did!'
      : `Day ${world.day} — ${season.name}. ${nextWeather === 'rainy' ? 'Rain watered every bed!' : nextWeather === 'sunny' ? 'A sunny day: crops will thirst.' : 'A cloudy day.'}`,
  );
  return summary;
}

export function isYearOver(world) {
  return world.day > SEASONS.length * DAYS_PER_SEASON;
}

export function starRating(world) {
  if (world.stats.earned >= 900) return 3;
  if (world.stats.earned >= 550) return 2;
  if (world.stats.earned >= 300) return 1;
  return 0;
}

export function gardenSummary(world) {
  let growing = 0;
  let ripe = 0;
  let thirsty = 0;
  for (const plot of world.plots) {
    if (!plot.crop) continue;
    if (isMature(plot)) ripe += 1;
    else growing += 1;
    if (plot.moisture < MOISTURE_NEED) thirsty += 1;
  }
  return { growing, ripe, thirsty };
}

export { COLS, ROWS, SEASONS, DAYS_PER_SEASON };
