// EMBERFALL ISLE — game object, input, loop, states, objectives, win/lose.
// Classic script: newGame / loop / update / interact / swing / eatFood /
// useBandage / tryCraft / tryTrade / winGame / loseGame are globals.

var game = null;
var keys = {};
var lastTs = 0;
var canvas = null;
var ctx = null;

function buildObjectives() {
  return [
    { id: 'wood8', text: 'Gather 8 wood', done: false },
    { id: 'fire', text: 'Build a campfire', done: false },
    { id: 'night1', text: 'Survive Night 1', done: false },
    { id: 'axe', text: 'Craft a stone axe', done: false },
    { id: 'mara', text: 'Meet Old Mara, the trader', done: false },
    { id: 'quest', text: 'Mara’s errand: 5 berries · 2 stone', done: false },
    { id: 'spear', text: 'Craft a spear', done: false },
    { id: 'trap', text: 'Set a wolf trap', done: false },
    { id: 'shelter', text: 'Build a shelter', done: false },
    { id: 'stock', text: 'Stockpile beacon parts (12 wood · 6 stone · 4 fibre)', done: false },
    { id: 'beacon', text: 'Build the signal beacon', done: false },
    { id: 'night5', text: 'Survive Night 5 — the dawn ship comes', done: false },
  ];
}

function updateObjectives(game) {
  var o = game.objectives;
  o[0].done = game.stats.woodGathered >= 8;
  o[1].done = game.flags.campfire;
  o[2].done = game.day >= 2;
  o[3].done = game.flags.axe;
  o[4].done = game.flags.metMara;
  o[5].done = game.flags.questDone;
  o[6].done = game.flags.spear;
  o[7].done = game.flags.trap;
  o[8].done = game.flags.shelter;
  o[9].done = game.flags.beacon || (game.inv.wood >= 12 && game.inv.stone >= 6 && game.inv.fiber >= 4);
  o[10].done = game.flags.beacon;
  // o[11] ('night5') is set only by winGame().
}

function loadImage(src) {
  var img = new Image();
  img.src = src;
  return img;
}

function newGame() {
  game = {
    state: 'title', day: 1, clock: 0, isNight: false, prevIsNight: false, time: 0,
    player: { x: 420, y: 1150, dirX: 0, dirY: 1, moving: false, walkT: 0, hp: 100, hunger: 100, warmth: 100, axe: 0, spear: 0, charm: false, torch: false, swing: 0, swingT: 0, swingCd: 0, hurtT: 0, gatherT: 0, gatherTarget: null },
    inv: { wood: 0, stone: 0, berries: 0, fiber: 0, bandage: 0, meal: 0, stew: 0 },
    world: buildWorld(), wolves: [], weather: 'clear', weatherT: 0,
    log: ['You wash up on Emberfall Isle. Find wood, stone and berries.'],
    floaters: [],
    objectives: buildObjectives(),
    stats: { woodGathered: 0, stoneGathered: 0, berriesGathered: 0, fiberGathered: 0, wolvesDriven: 0, notesRead: 0, tradesMade: 0, crafted: 0 },
    flags: { campfire: false, axe: false, spear: false, trap: false, shelter: false, beacon: false, metMara: false, questDone: false },
    camera: { x: 0, y: 0 }, prompt: null, message: null, messageT: 0, noteOpen: null, endStats: null, muted: false,
    images: { ground: loadImage('assets/isle-day.jpg'), title: loadImage('assets/title.jpg'), mara: loadImage('assets/mara.jpg') },
    ui: { craftRects: [], tradeRects: [] },
  };
  game.camera.x = clamp(game.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  game.camera.y = clamp(game.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  return game;
}

function startGame() {
  Sfx.init();
  game.state = 'playing';
  game.log.push('Day 1 — gather what you can before dark.');
}

function nearStructure(game, type, radius) {
  for (var i = 0; i < game.world.structures.length; i++) {
    var s = game.world.structures[i];
    if (s.type !== type) continue;
    if (type === 'campfire' && !s.lit) continue;
    if (dist(game.player.x, game.player.y, s.x, s.y) <= radius) return s;
  }
  return null;
}

function update(game, dt) {
  // Clock + day rollover.
  game.clock += dt;
  if (game.clock >= DAY_LEN) {
    game.clock -= DAY_LEN;
    game.day++;
    if (game.day > TOTAL_DAYS) {
      if (game.flags.beacon) winGame();
      else loseGame('The sixth dawn came and no signal rose. The ship sailed past.');
      return;
    }
    game.log.push('Day ' + game.day + ' — the isle wakes.');
  }

  // Day/night transitions, checked every frame.
  game.isNight = game.clock >= DAY_PART;
  if (game.isNight && !game.prevIsNight) {
    spawnWolvesForNight(game);
    game.log.push('Night falls. Something howls.');
  } else if (!game.isNight && game.prevIsNight) {
    dawnWolvesFlee(game);
    game.log.push('Dawn breaks over Emberfall Isle.');
  }
  game.prevIsNight = game.isNight;

  updateWeather(game, dt);

  // Movement.
  var mx = 0, my = 0;
  if (keys['w'] || keys['arrowup']) my -= 1;
  if (keys['s'] || keys['arrowdown']) my += 1;
  if (keys['a'] || keys['arrowleft']) mx -= 1;
  if (keys['d'] || keys['arrowright']) mx += 1;
  var len = Math.sqrt(mx * mx + my * my);
  var p = game.player;
  if (len > 0) {
    mx /= len; my /= len;
    p.dirX = mx; p.dirY = my;
    p.moving = true;
    p.walkT += dt * 10;
    if (p.gatherTarget) p.gatherTarget = null; // moving cancels gathering
  } else {
    p.moving = false;
  }
  var speed = PLAYER_SPEED * (p.gatherTarget ? 0.82 : 1);
  p.x = clamp(p.x + mx * speed * dt, 30, WORLD_W - 30);
  p.y = clamp(p.y + my * speed * dt, 30, WORLD_H - 30);

  // Gathering channel (started by E, runs on its own).
  if (p.gatherTarget) {
    var res = p.gatherTarget;
    if (res.hits <= 0 || dist(p.x, p.y, res.x, res.y) > GATHER_RANGE + 12) {
      p.gatherTarget = null;
    } else {
      p.gatherT -= dt;
      if (p.gatherT <= 0) {
        res.hits--;
        var amt = resourceYield(res, p.axe > 0);
        var label = resourceLabel(res.kind);
        var statKey = label === 'fibre' ? 'fiberGathered' : label + 'Gathered';
        game.inv[label === 'fibre' ? 'fiber' : label] += amt;
        game.stats[statKey] += amt;
        game.floaters.push({ x: res.x, y: res.y - 20, text: '+' + amt + ' ' + label.toUpperCase(), color: '#ffd682', t: 0 });
        Sfx.chop();
        if (res.hits <= 0) game.log.push('That ' + res.kind + ' is picked clean.');
        p.gatherTarget = null;
      }
    }
  }

  // Swing timer + cooldown.
  if (p.swingT > 0) p.swingT -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;

  // Wolves keep updating while any remain, even just after dawn.
  if (game.isNight || game.wolves.length > 0) updateWolves(game, dt);

  // Hunger / warmth / health.
  var inShelter = !!nearStructure(game, 'shelter', SHELTER_RADIUS);
  var nearFire = !!nearStructure(game, 'campfire', FIRE_RADIUS);
  var hungerDrain = HUNGER_DRAIN * dt * (inShelter && game.isNight ? 0.5 : 1);
  var warmthDrain = 0;
  if (game.isNight) {
    warmthDrain = (game.weather === 'rain' ? WARMTH_RAIN_DRAIN : WARMTH_NIGHT_DRAIN) * dt;
    if (p.torch) warmthDrain *= 0.6;
    if (p.charm) warmthDrain *= 0.5; // v2: Ember Charm from Mara's errand
  } else if (game.weather === 'rain') {
    warmthDrain = 0.6 * dt;
  }
  if (nearFire) warmthDrain -= 5 * dt;
  if (inShelter && game.isNight) warmthDrain -= 4 * dt;
  p.hunger = clamp(p.hunger - hungerDrain, 0, 100);
  p.warmth = clamp(p.warmth - warmthDrain, 0, 100);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DPS * dt;
    if (!game.message) { game.message = 'You are starving — eat! (Q)'; game.messageT = 1.5; }
  }
  if (p.warmth <= 0) {
    p.hp -= FREEZE_DPS * dt;
    if (!game.message) { game.message = 'You are freezing — find fire!'; game.messageT = 1.5; }
  }
  if (nearFire && p.hp < 100) p.hp = clamp(p.hp + REGEN_NEAR_FIRE * dt, 0, 100);
  if (inShelter && game.isNight && p.hp < 100) p.hp = clamp(p.hp + REGEN_SHELTER * dt, 0, 100);
  p.hp = clamp(p.hp, 0, 100);
  if (p.hp <= 0) {
    var cause = p.hunger <= 0 ? 'Hunger took you on Day ' + game.day + '.' :
      p.warmth <= 0 ? 'The cold took you on Night ' + game.day + '.' :
      'The wolves took you on Night ' + game.day + '.';
    loseGame(cause);
    return;
  }

  // Message + floaters decay.
  if (game.messageT > 0) { game.messageT -= dt; if (game.messageT <= 0) game.message = null; }
  for (var i = game.floaters.length - 1; i >= 0; i--) {
    var f = game.floaters[i];
    f.t += dt; f.y -= 24 * dt;
    if (f.t > 1.1) game.floaters.splice(i, 1);
  }

  // Context prompt.
  var it = nearestInteractable(game, p.x, p.y);
  game.prompt = null;
  if (it) {
    if (it.kind === 'resource') game.prompt = 'E — Gather ' + resourceLabel(it.res.kind);
    else if (it.kind === 'note') game.prompt = 'E — Read: ' + it.note.title;
    else if (it.kind === 'trader') game.prompt = 'E — Talk to Old Mara';
    else if (it.kind === 'structure' && it.s.type === 'campfire' && game.isNight) game.prompt = 'Campfire burning — wolves keep away';
  }

  // Camera follows the player.
  var tx = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  var ty = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  game.camera.x += (tx - game.camera.x) * Math.min(1, 8 * dt);
  game.camera.y += (ty - game.camera.y) * Math.min(1, 8 * dt);

  updateObjectives(game);
}

function interact() {
  if (game.state !== 'playing') return;
  var it = nearestInteractable(game, game.player.x, game.player.y);
  if (!it) return;
  if (it.kind === 'resource') {
    if (game.player.gatherTarget !== it.res) {
      game.player.gatherTarget = it.res;
      game.player.gatherT = game.player.axe ? 0.28 : GATHER_TIME;
    }
  } else if (it.kind === 'note') {
    game.noteOpen = it.note;
    if (!it.note.read) { it.note.read = true; game.stats.notesRead++; }
    game.state = 'note';
    Sfx.pickup();
  } else if (it.kind === 'trader') {
    game.state = 'trade';
    if (!game.flags.metMara) {
      game.flags.metMara = true;
      game.log.push('Old Mara: "Fire keeps the wolves honest, traveller."');
    }
    Sfx.pickup();
  }
}

function swing() {
  if (game.state !== 'playing') return;
  var p = game.player;
  if (p.swingCd > 0 || p.swingT > 0) return;
  p.swingT = SWING_TIME;
  p.swingCd = 0.45;
  p.swing = 1;
  // v2: a spear outranges the axe and kills a wolf in one hit.
  var hasSpear = p.spear > 0;
  var range = hasSpear ? SPEAR_RANGE : SWING_RANGE;
  var arc = hasSpear ? SPEAR_ARC : SWING_ARC;
  var dmg = hasSpear ? SPEAR_DMG : (p.axe > 0 ? 2 : 1);
  var pa = Math.atan2(p.dirY, p.dirX);
  for (var i = game.wolves.length - 1; i >= 0; i--) {
    var w = game.wolves[i];
    if (dist(p.x, p.y, w.x, w.y) > range) continue;
    var wa = Math.atan2(w.y - p.y, w.x - p.x);
    var diff = Math.abs(wa - pa);
    diff = Math.min(diff, Math.PI * 2 - diff);
    if (diff <= arc / 2 + 0.35) hurtWolf(game, w, dmg, p.x, p.y);
  }
}

function eatFood() {
  if (game.state !== 'playing') return;
  var p = game.player, inv = game.inv;
  if (inv.stew > 0) {
    inv.stew--; p.hunger = clamp(p.hunger + 50, 0, 100); p.warmth = clamp(p.warmth + 30, 0, 100);
    game.log.push('You eat Mara’s warm stew. +50 hunger, +30 warmth.');
  } else if (inv.meal > 0) {
    inv.meal--; p.hunger = clamp(p.hunger + 70, 0, 100);
    game.log.push('You eat a cooked meal. +70 hunger.');
  } else if (inv.berries > 0) {
    inv.berries--; p.hunger = clamp(p.hunger + 25, 0, 100);
    game.log.push('You eat berries. +25 hunger.');
  } else {
    game.log.push('Nothing to eat — gather berries.');
    return;
  }
  Sfx.eat();
}

function useBandage() {
  if (game.state !== 'playing') return;
  var p = game.player, inv = game.inv;
  if (inv.bandage > 0 && p.hp < 100) {
    inv.bandage--; p.hp = clamp(p.hp + 45, 0, 100);
    game.log.push('You bandage your wounds. +45 health.');
    Sfx.eat();
  } else if (p.hp >= 100) {
    game.log.push('Already at full health.');
  } else {
    game.log.push('No bandages — trade berries with Mara.');
  }
}

function tryCraft(id) {
  if (game.state !== 'playing') return;
  if (canCraft(game, id)) {
    craft(game, id);
  } else {
    var r = null;
    for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) r = RECIPES[i];
    if (r) game.log.push('Not enough for ' + r.name + ' — needs ' + costText(r.cost) + '.');
  }
}

function tryTrade(id) {
  if (game.state !== 'trade') return;
  if (!trade(game, id)) game.log.push('Mara shakes her head — not enough for that.');
}

function winGame() {
  game.state = 'won';
  game.objectives[11].done = true;
  game.endStats = {
    daysSurvived: 5,
    woodGathered: game.stats.woodGathered, stoneGathered: game.stats.stoneGathered,
    wolvesDriven: game.stats.wolvesDriven, notesRead: game.stats.notesRead,
    tradesMade: game.stats.tradesMade, questDone: game.flags.questDone,
    spear: !!game.player.spear, cause: null,
  };
  game.log.push('The dawn ship answers your beacon!');
  Sfx.win();
}

function loseGame(cause) {
  game.state = 'lost';
  game.endStats = {
    daysSurvived: clamp(game.day - 1, 0, 5),
    woodGathered: game.stats.woodGathered, stoneGathered: game.stats.stoneGathered,
    wolvesDriven: game.stats.wolvesDriven, notesRead: game.stats.notesRead,
    tradesMade: game.stats.tradesMade, questDone: game.flags.questDone,
    spear: !!game.player.spear, cause: cause,
  };
  Sfx.lose();
}

function loop(ts) {
  requestAnimationFrame(loop);
  var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
  lastTs = ts;
  game.time += dt;
  if (game.state === 'playing') update(game, dt);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (game.state === 'title') {
    drawTitle(ctx, game);
  } else {
    drawGame(ctx, game);
    if (game.state === 'won') drawEndScreen(ctx, game, true);
    else if (game.state === 'lost') drawEndScreen(ctx, game, false);
    else {
      drawHUD(ctx, game);
      if (game.state === 'trade') drawTradePanel(ctx, game);
      else if (game.state === 'note') drawNotePanel(ctx, game);
      else if (game.state === 'paused') {
        ctx.fillStyle = 'rgba(8,12,20,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
        ctx.font = '16px sans-serif';
        ctx.fillText('ESC to resume', VIEW_W / 2, VIEW_H / 2 + 24);
        ctx.textAlign = 'left';
      }
    }
  }
}

function canvasPos(e) {
  var rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * (VIEW_W / rect.width), y: (e.clientY - rect.top) * (VIEW_H / rect.height) };
}

function onClick(e) {
  Sfx.init();
  var pos = canvasPos(e);
  if (game.state === 'title') { startGame(); return; }
  if (game.state === 'won' || game.state === 'lost') { newGame(); game.state = 'playing'; return; }
  if (game.state === 'note') { game.state = 'playing'; return; }
  if (game.state === 'trade') {
    var qr = game.ui.questRect;
    if (qr && pos.x >= qr.x && pos.x <= qr.x + qr.w && pos.y >= qr.y && pos.y <= qr.y + qr.h) { completeQuest(game); return; }
    for (var i = 0; i < game.ui.tradeRects.length; i++) {
      var r = game.ui.tradeRects[i];
      if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) { tryTrade(r.id); return; }
    }
    return;
  }
  if (game.state === 'playing') {
    for (var j = 0; j < game.ui.craftRects.length; j++) {
      var c = game.ui.craftRects[j];
      if (pos.x >= c.x && pos.x <= c.x + c.w && pos.y >= c.y && pos.y <= c.y + c.h) { tryCraft(c.id); return; }
    }
  }
}

function onKeyDown(e) {
  var k = e.key.toLowerCase();
  if (k === ' ' || k.indexOf('arrow') === 0) e.preventDefault();
  Sfx.init();
  if (e.repeat) { keys[k] = true; return; }
  keys[k] = true;
  if (k === 'm') {
    game.muted = !game.muted;
    Sfx.setMuted(game.muted);
    game.log.push(game.muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (game.state === 'title') {
    if (k === 'enter' || k === ' ') startGame();
    return;
  }
  if (game.state === 'won' || game.state === 'lost') {
    if (k === 'enter') { newGame(); game.state = 'playing'; }
    return;
  }
  if (game.state === 'paused') {
    if (k === 'escape' || k === 'p' || k === 'enter') game.state = 'playing';
    return;
  }
  if (game.state === 'trade') {
    if (k === 'escape' || k === 'e') game.state = 'playing';
    else if (k >= '1' && k <= '3') tryTrade(TRADES[parseInt(k, 10) - 1].id);
    else if (k === '4') completeQuest(game);
    return;
  }
  if (game.state === 'note') {
    if (k === 'escape' || k === 'e' || k === 'enter') game.state = 'playing';
    return;
  }
  // playing
  if (k === 'e') interact();
  else if (k === ' ') swing();
  else if (k === 'q') eatFood();
  else if (k === 'r') useBandage();
  else if (k === 'escape' || k === 'p') game.state = 'paused';
  else if (k >= '1' && k <= '8') tryCraft(RECIPES[parseInt(k, 10) - 1].id);
}

function onKeyUp(e) {
  keys[e.key.toLowerCase()] = false;
}

// Debug + test hook: drives the REAL game functions, never fake numbers.
window.SURVIVAL_DEBUG = {
  game: function () { return game; },
  give: function (res, n) { game.inv[res] = (game.inv[res] || 0) + n; },
  skipTo: function (day, clock) { game.day = day; game.clock = clock; },
  craft: function (id) { return craft(game, id); },
  newGame: newGame,
};

// Boot: the script tag sits at the end of body, so the DOM is ready.
canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
ctx = canvas.getContext('2d');
newGame();
var params = new URLSearchParams(window.location.search);
var shot = params.get('shot');
if (shot) applyShot(game, shot);
window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
canvas.addEventListener('click', onClick);
requestAnimationFrame(loop);
