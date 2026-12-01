// EMBERFALL ISLE — crafting recipes and Mara's trades.
// Classic script: RECIPES / TRADES are globals read by render.js and main.js.

var RECIPES = [
  { id: 'campfire', name: 'Campfire', key: '1', cost: { wood: 5, stone: 3, berries: 0, fiber: 0 }, desc: 'Fire that warms you and keeps wolves away', once: false },
  { id: 'axe', name: 'Stone Axe', key: '2', cost: { wood: 3, stone: 2, berries: 0, fiber: 0 }, desc: 'Gather twice as much, swing twice as hard', once: true },
  { id: 'shelter', name: 'Shelter', key: '3', cost: { wood: 8, stone: 0, berries: 0, fiber: 4 }, desc: 'Sleep safe: warmth returns, hunger slows', once: false },
  { id: 'torch', name: 'Torch', key: '4', cost: { wood: 2, stone: 0, berries: 0, fiber: 1 }, desc: 'Carry light — wolves keep their distance', once: true },
  { id: 'beacon', name: 'Signal Beacon', key: '5', cost: { wood: 12, stone: 6, berries: 0, fiber: 4 }, desc: 'Light it before the sixth dawn to be rescued', once: true },
];

var TRADES = [
  { id: 'bandage', name: 'Bandage', cost: { wood: 0, stone: 0, berries: 5, fiber: 0 }, give: { bandage: 1 }, desc: 'Mara’s clean linen — heals 45 health (R to use)' },
  { id: 'meal', name: 'Cooked Meal', cost: { wood: 4, stone: 0, berries: 0, fiber: 0 }, give: { meal: 1 }, desc: 'Hot stewed roots — restores 70 hunger (Q to eat)' },
  { id: 'stew', name: 'Mara’s Warm Stew', cost: { wood: 2, stone: 0, berries: 3, fiber: 0 }, give: { stew: 1 }, desc: 'Herbs and heat — +50 hunger and +30 warmth (Q to eat)' },
];

function costText(cost) {
  var parts = [];
  if (cost.wood) parts.push(cost.wood + 'W');
  if (cost.stone) parts.push(cost.stone + 'S');
  if (cost.berries) parts.push(cost.berries + 'B');
  if (cost.fiber) parts.push(cost.fiber + 'F');
  return parts.join('+');
}

function hasCost(inv, cost) {
  return inv.wood >= (cost.wood || 0) && inv.stone >= (cost.stone || 0) &&
    inv.berries >= (cost.berries || 0) && inv.fiber >= (cost.fiber || 0);
}

function payCost(inv, cost) {
  inv.wood -= cost.wood || 0;
  inv.stone -= cost.stone || 0;
  inv.berries -= cost.berries || 0;
  inv.fiber -= cost.fiber || 0;
}

function recipeDone(game, id) {
  if (id === 'axe') return !!game.player.axe;
  if (id === 'torch') return !!game.player.torch;
  if (id === 'beacon') return !!game.flags.beacon;
  return false;
}

function canCraft(game, id) {
  var r = null;
  for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) r = RECIPES[i];
  if (!r) return false;
  if (r.once && recipeDone(game, id)) return false;
  return hasCost(game.inv, r.cost);
}

function craft(game, id) {
  if (!canCraft(game, id)) return false;
  var r = null;
  for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) r = RECIPES[i];
  payCost(game.inv, r.cost);
  var p = game.player;
  var px = clamp(p.x + p.dirX * 56, 60, WORLD_W - 60);
  var py = clamp(p.y + p.dirY * 56, 60, WORLD_H - 60);
  if (id === 'campfire') {
    game.world.structures.push({ type: 'campfire', x: px, y: py, lit: true });
    game.flags.campfire = true;
    game.log.push('You build a campfire. Its light pushes the dark back.');
  } else if (id === 'axe') {
    p.axe = 1;
    game.flags.axe = true;
    game.log.push('You lash a stone axe. Gathering is twice as fast.');
  } else if (id === 'shelter') {
    game.world.structures.push({ type: 'shelter', x: px, y: py, lit: false });
    game.flags.shelter = true;
    game.log.push('You raise a shelter. Rest here at night to recover.');
  } else if (id === 'torch') {
    p.torch = true;
    game.log.push('You light a torch. Wolves will think twice.');
  } else if (id === 'beacon') {
    game.world.structures.push({ type: 'beacon', x: px, y: py, lit: true });
    game.flags.beacon = true;
    game.message = 'THE BEACON IS LIT — survive Night 5 and the dawn ship will see you!';
    game.messageT = 6;
    game.log.push('The signal beacon burns! Hold out until the sixth dawn.');
  }
  game.stats.crafted = (game.stats.crafted || 0) + 1;
  game.floaters.push({ x: p.x, y: p.y - 30, text: r.name.toUpperCase() + ' BUILT', color: '#ffd682', t: 0 });
  Sfx.craft();
  return true;
}

function canTrade(game, id) {
  var t = null;
  for (var i = 0; i < TRADES.length; i++) if (TRADES[i].id === id) t = TRADES[i];
  if (!t) return false;
  return hasCost(game.inv, t.cost);
}

function trade(game, id) {
  if (!canTrade(game, id)) return false;
  var t = null;
  for (var i = 0; i < TRADES.length; i++) if (TRADES[i].id === id) t = TRADES[i];
  payCost(game.inv, t.cost);
  for (var k in t.give) game.inv[k] = (game.inv[k] || 0) + t.give[k];
  game.stats.tradesMade++;
  game.log.push('Mara trades you: ' + t.name + '. "Fair is fair, traveller."');
  Sfx.craft();
  return true;
}
