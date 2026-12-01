// EMBERFALL ISLE — tuning constants and tiny helpers.
// Classic script: every other game file reads CFG and these helpers as globals.

var CFG = {
  WORLD_W: 2400,
  WORLD_H: 1600,
  VIEW_W: 1280,
  VIEW_H: 720,
  DAY_LEN: 90,          // seconds per day: 50 day + 40 night
  DAY_PART: 50,
  NIGHT_PART: 40,
  TOTAL_DAYS: 5,
  PLAYER_SPEED: 178,
  PLAYER_RADIUS: 15,
  GATHER_RANGE: 66,
  INTERACT_RANGE: 74,
  SWING_RANGE: 78,
  SWING_ARC: 1.9,       // radians of the axe arc
  SWING_TIME: 0.34,
  SPEAR_RANGE: 108,     // v2: spear reaches further than the axe
  SPEAR_ARC: 2.2,
  SPEAR_DMG: 3,         // v2: spear kills a wolf in one hit
  TRAP_RADIUS: 64,      // v2: wolf trap trigger radius
  BEACON_FLAME: 3,      // v2: beacon flame charges on the final night
  QUEST_BERRIES: 5,     // v2: Mara's errand — berries she wants
  QUEST_STONE: 2,       // v2: Mara's errand — stone she wants
  GATHER_TIME: 0.45,    // seconds per gather action (axe: 0.28)
  WOLF_STALK_SPEED: 96,
  WOLF_LUNGE_SPEED: 265,
  WOLF_WINDUP: 0.55,
  WOLF_HP: 3,
  FIRE_RADIUS: 190,     // campfire light + warmth radius
  TORCH_RADIUS: 150,
  SHELTER_RADIUS: 110,
  HUNGER_DRAIN: 0.55,   // per second
  WARMTH_NIGHT_DRAIN: 2.1,
  WARMTH_RAIN_DRAIN: 3.6,
  STARVE_DPS: 2.0,
  FREEZE_DPS: 3.0,
  REGEN_NEAR_FIRE: 1.6,
  REGEN_SHELTER: 2.0,
};

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function dist(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randi(a, b) { return Math.floor(rand(a, b + 1)); }
function choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Deterministic RNG for world layout so every load builds the same isle.
function mulberry32(seed) {
  var s = seed >>> 0;
  return function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    var t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtClock(daySeconds) {
  // Day starts at 06:00; DAY_LEN seconds map to a 24h clock for the HUD dial.
  var h = 6 + (daySeconds / CFG.DAY_LEN) * 24;
  var hh = Math.floor(h) % 24, mm = Math.floor((h - Math.floor(h)) * 60);
  return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
}

// Bare global aliases so every module can read the tuning values directly.
var WORLD_W = CFG.WORLD_W, WORLD_H = CFG.WORLD_H;
var VIEW_W = CFG.VIEW_W, VIEW_H = CFG.VIEW_H;
var DAY_LEN = CFG.DAY_LEN, DAY_PART = CFG.DAY_PART, NIGHT_PART = CFG.NIGHT_PART;
var TOTAL_DAYS = CFG.TOTAL_DAYS;
var PLAYER_SPEED = CFG.PLAYER_SPEED, PLAYER_RADIUS = CFG.PLAYER_RADIUS;
var GATHER_RANGE = CFG.GATHER_RANGE, INTERACT_RANGE = CFG.INTERACT_RANGE;
var SWING_RANGE = CFG.SWING_RANGE, SWING_ARC = CFG.SWING_ARC, SWING_TIME = CFG.SWING_TIME;
var SPEAR_RANGE = CFG.SPEAR_RANGE, SPEAR_ARC = CFG.SPEAR_ARC, SPEAR_DMG = CFG.SPEAR_DMG;
var TRAP_RADIUS = CFG.TRAP_RADIUS, BEACON_FLAME = CFG.BEACON_FLAME;
var QUEST_BERRIES = CFG.QUEST_BERRIES, QUEST_STONE = CFG.QUEST_STONE;
var GATHER_TIME = CFG.GATHER_TIME;
var FIRE_RADIUS = CFG.FIRE_RADIUS, TORCH_RADIUS = CFG.TORCH_RADIUS, SHELTER_RADIUS = CFG.SHELTER_RADIUS;
var WOLF_STALK_SPEED = CFG.WOLF_STALK_SPEED, WOLF_LUNGE_SPEED = CFG.WOLF_LUNGE_SPEED;
var WOLF_WINDUP = CFG.WOLF_WINDUP, WOLF_HP = CFG.WOLF_HP;
var HUNGER_DRAIN = CFG.HUNGER_DRAIN, WARMTH_NIGHT_DRAIN = CFG.WARMTH_NIGHT_DRAIN;
var WARMTH_RAIN_DRAIN = CFG.WARMTH_RAIN_DRAIN, STARVE_DPS = CFG.STARVE_DPS;
var FREEZE_DPS = CFG.FREEZE_DPS, REGEN_NEAR_FIRE = CFG.REGEN_NEAR_FIRE, REGEN_SHELTER = CFG.REGEN_SHELTER;
