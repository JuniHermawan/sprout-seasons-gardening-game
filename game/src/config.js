// Sprout Seasons — tuning and content data.
// One clear job: every number and name the garden runs on, so balance lives here
// and nowhere else. All crop and season names are original to this game.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const COLS = 6;
export const ROWS = 4;
export const PLOTS = COLS * ROWS;

export const DAYS_PER_SEASON = 10;
export const SEASONS = [
  { name: 'Spring', color: '#7ec850', sky: ['#bfe8ff', '#dff5d8'], soil: '#7a5230' },
  { name: 'Summer', color: '#f2b705', sky: ['#8fd0ff', '#fff3b0'], soil: '#8a5a33' },
  { name: 'Autumn', color: '#e07b39', sky: ['#ffd9a0', '#ffeecf'], soil: '#7c4f2a' },
  { name: 'Winter', color: '#7fb3d5', sky: ['#cfe4f5', '#eef6fb'], soil: '#6b4a2e' },
];

export const DAY_SECONDS = 75; // real seconds in one garden day
export const CAN_CAPACITY = 10; // pours per full watering can
export const WATER_PER_POUR = 45; // moisture points one pour adds
export const MOISTURE_NEED = 25; // a crop only grows while moisture is at least this
export const MOISTURE_DECAY = 35; // moisture lost by every plot overnight
export const START_COINS = 40;
export const WITHER_DAYS = 2; // mature crops left unharvested this long wilt away

// Crops pay off on different schedules: fast cheap carrots against slow rich
// pumpkins, so every day asks what to plant now versus what the season rewards.
export const CROPS = [
  {
    id: 'carrot', name: 'Star Carrot', short: 'Carrot',
    seedCost: 3, growDays: 2, yieldMin: 1, yieldMax: 2, sellPrice: 3,
    favorite: 'Spring', color: '#ff8c42', leaf: '#3f9e4d',
    blurb: 'Fast and cheap. Two days from seed to supper.',
  },
  {
    id: 'sunpetal', name: 'Sunpetal Bloom', short: 'Sunpetal',
    seedCost: 5, growDays: 3, yieldMin: 1, yieldMax: 2, sellPrice: 8,
    favorite: 'Summer', color: '#ffd93b', leaf: '#4caf50',
    blurb: 'A flower that follows the sun. Worth a pretty coin.',
  },
  {
    id: 'turnip', name: 'Frost Turnip', short: 'Turnip',
    seedCost: 6, growDays: 4, yieldMin: 2, yieldMax: 3, sellPrice: 7,
    favorite: 'Winter', color: '#e8e4f0', leaf: '#7fb069',
    blurb: 'The only crop that loves the cold. Winter gold.',
  },
  {
    id: 'moonberry', name: 'Moonberry', short: 'Moonberry',
    seedCost: 8, growDays: 5, yieldMin: 1, yieldMax: 2, sellPrice: 9,
    favorite: 'Autumn', color: '#7b5cff', leaf: '#5b8c5a',
    blurb: 'Glows faintly at dusk. Ripens slow, sells sweet.',
  },
  {
    id: 'corn', name: 'Golden Corn', short: 'Corn',
    seedCost: 9, growDays: 6, yieldMin: 2, yieldMax: 3, sellPrice: 10,
    favorite: 'Summer', color: '#ffc93c', leaf: '#6ab04c',
    blurb: 'Tall, golden, generous. Summer’s workhorse.',
  },
  {
    id: 'pumpkin', name: 'Ember Pumpkin', short: 'Pumpkin',
    seedCost: 12, growDays: 7, yieldMin: 1, yieldMax: 2, sellPrice: 18,
    favorite: 'Autumn', color: '#e86a17', leaf: '#4e9b47',
    blurb: 'A week of patience for the biggest payday in the patch.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

export const START_SEEDS = { carrot: 4, sunpetal: 3, turnip: 2, moonberry: 2, corn: 1, pumpkin: 1 };

export const WEATHER = {
  sunny: { name: 'Sunny', chance: 0.55, icon: '☀' },
  cloudy: { name: 'Cloudy', chance: 0.20, icon: '☁' },
  rainy: { name: 'Rainy', chance: 0.25, icon: '☂' },
};

export const PEST_CHANCE_PER_CROP = 0.08; // per growing crop, per night
export const WEED_CHANCE_PER_EMPTY = 0.10; // per empty plot, per night

export function seasonOf(day) {
  return SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function seasonFactor(crop, day) {
  const season = seasonOf(day).name;
  if (crop.favorite === season) return 1.3;
  if (season === 'Winter' && crop.id !== 'turnip') return 0.7;
  return 1;
}

// Layout: every rect the renderer draws and the input handler hit-tests.
// Garden beds are the hero; panels stay narrow so the beds dominate the view.
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: VIEW_W, h: 64 },
  leftPanel: { x: 0, y: 64, w: 224, h: VIEW_H - 64 },
  garden: { x: 244, y: 92, w: 812, h: 636 },
  rightPanel: { x: 1076, y: 64, w: 204, h: VIEW_H - 64 },
  messageBar: { x: 244, y: 736, w: 812, h: 52 },
};

export function plotRect(col, row) {
  const g = LAYOUT.garden;
  const gap = 10;
  const pw = (g.w - gap * (COLS - 1)) / COLS;
  const ph = (g.h - gap * (ROWS - 1)) / ROWS;
  return { x: g.x + col * (pw + gap), y: g.y + row * (ph + gap), w: pw, h: ph };
}

export function plotAt(px, py) {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const r = plotRect(col, row);
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return row * COLS + col;
    }
  }
  return -1;
}
