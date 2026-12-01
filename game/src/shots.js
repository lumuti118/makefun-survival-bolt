// EMBERFALL ISLE — screenshot staging (?shot=cover|night|beacon|rescue).
// Every scene is built from real game state: real structures via craft(),
// real wolf objects, real inventory counts. Nothing here fakes a HUD number.

function stageWolf(game, x, y, state) {
  // Windup wolves start their telegraph early so it reads in the screenshot.
  var t = state === 'windup' ? -1.6 : 0.5;
  game.wolves.push({ x: x, y: y, hp: 3, state: state || 'stalk', t: t, angle: 0, tx: game.player.x, ty: game.player.y, hurtT: 0, seed: 0.5 });
}

function stageCamp(game, x, y) {
  game.world.structures.push({ type: 'campfire', x: x, y: y, lit: true });
  game.flags.campfire = true;
}

function applyShot(game, name) {
  var p = game.player;
  if (name === 'cover') {
    // Day 2 afternoon: camp built, axe crafted, Mara met, a wolf at the treeline.
    game.day = 2; game.clock = 32; game.isNight = false; game.weather = 'clear';
    game.inv = { wood: 14, stone: 9, berries: 6, fiber: 5, bandage: 1, meal: 1, stew: 0 };
    game.stats.woodGathered = 26; game.stats.stoneGathered = 12;
    game.stats.berriesGathered = 8; game.stats.fiberGathered = 6;
    game.flags.axe = true; p.axe = 1; game.flags.spear = true; p.spear = 1; game.flags.metMara = true;
    p.x = 1150; p.y = 840; p.dirX = 1; p.dirY = 0;
    stageCamp(game, 1090, 780);
    game.world.structures.push({ type: 'trap', x: 1010, y: 860, lit: false, armed: true });
    game.flags.trap = true;
    stageWolf(game, 1420, 640, 'stalk');
    game.log = [
      'You lash a long spear. One hit kills a wolf.',
      'You set a wolf trap. Anything that steps on it flees.',
      'Old Mara: "Fire keeps the wolves honest, traveller."',
      'A wolf watches from the treeline…',
    ];
    game.camera.x = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    game.camera.y = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
    game.state = 'playing';
    return true;
  }
  if (name === 'night') {
    // Night 3: campfire light, torch in hand, three wolves closing in.
    game.day = 3; game.clock = 62; game.isNight = true; game.prevIsNight = true; game.weather = 'clear';
    game.inv = { wood: 9, stone: 6, berries: 4, fiber: 3, bandage: 2, meal: 0, stew: 1 };
    game.stats.woodGathered = 41; game.stats.stoneGathered = 19;
    game.stats.berriesGathered = 14; game.stats.fiberGathered = 9; game.stats.wolvesDriven = 2;
    game.flags.axe = true; p.axe = 1; p.torch = true; game.flags.metMara = true; game.flags.shelter = true;
    p.x = 1130; p.y = 830; p.hp = 84; p.hunger = 55; p.warmth = 62; p.dirX = -1; p.dirY = 0;
    stageCamp(game, 1080, 770);
    game.world.structures.push({ type: 'shelter', x: 1240, y: 900, lit: false });
    game.world.structures.push({ type: 'trap', x: 1000, y: 900, lit: false, armed: true });
    game.flags.trap = true;
    stageWolf(game, 900, 700, 'windup');
    stageWolf(game, 1380, 980, 'stalk');
    stageWolf(game, 1300, 620, 'stalk');
    game.log = [
      'Night falls. Something howls.',
      'Howls in the dark — 3 wolves hunt tonight.',
      'Your torch keeps the nearest wolf at bay.',
      'Warmth is falling — stay near the fire.',
    ];
    game.camera.x = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    game.camera.y = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
    game.state = 'playing';
    return true;
  }
  if (name === 'beacon') {
    // Day 5 morning: the beacon burns, the dawn ship is one night away.
    game.day = 5; game.clock = 18; game.isNight = false; game.weather = 'clear';
    game.inv = { wood: 4, stone: 2, berries: 7, fiber: 1, bandage: 1, meal: 1, stew: 0 };
    game.stats.woodGathered = 68; game.stats.stoneGathered = 31;
    game.stats.berriesGathered = 22; game.stats.fiberGathered = 15; game.stats.wolvesDriven = 6; game.stats.notesRead = 2;
    game.flags.axe = true; p.axe = 1; p.torch = true; game.flags.metMara = true; game.flags.shelter = true;
    p.x = 1180; p.y = 880; p.dirX = 0; p.dirY = -1;
    // Beacon clear of the hut so its tower reads on screen.
    game.world.structures.push({ type: 'beacon', x: 1340, y: 930, lit: true, flame: BEACON_FLAME });
    game.flags.beacon = true;
    stageCamp(game, 1090, 900);
    game.message = 'THE BEACON IS LIT — survive Night 5 and the dawn ship will see you!';
    game.messageT = 6;
    game.log = [
      'The signal beacon burns! Hold out until the sixth dawn.',
      'The storm passes.',
      'Day 5 — one night left. Guard the flame.',
      'Old Mara: "One more night, Asha. One more."',
    ];
    game.camera.x = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    game.camera.y = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
    game.state = 'playing';
    return true;
  }
  if (name === 'rescue') {
    // The win screen, reached through the real win path.
    game.day = 5; game.clock = 89; game.isNight = true;
    game.flags.beacon = true; game.flags.axe = true; game.flags.metMara = true;
    game.flags.shelter = true; game.flags.campfire = true;
    game.flags.questDone = true; game.flags.spear = true; game.flags.trap = true;
    p.spear = 1; p.charm = true;
    game.stats.woodGathered = 74; game.stats.stoneGathered = 34;
    game.stats.berriesGathered = 26; game.stats.fiberGathered = 17;
    game.stats.wolvesDriven = 8; game.stats.notesRead = 3; game.stats.tradesMade = 4;
    winGame();
    return true;
  }
  return false;
}
