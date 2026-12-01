function buildWorld() {
    var rng = mulberry32(1337);
    // Shadow the global rand() with the seeded one: the isle is identical every load.
    var rand = function (a, b) { return a + rng() * (b - a); };
    var resources = [];
    var notes = [];
    var trader = {x: 1200, y: 760, name: "Old Mara"};
    var wreck = {x: 320, y: 1240};
    var structures = [];

    // Helper to check distance from excluded points
    function isTooClose(x, y) {
        var distTrader = dist(x, y, 1200, 760);
        var distWreck = dist(x, y, 320, 1240);
        var distSpawn = dist(x, y, 420, 1150);
        return distTrader < 130 || distWreck < 130 || distSpawn < 130;
    }

    // Resource Generation Logic
    var allResourcesToPlace = {
        tree: 42,
        rock: 24,
        bush: 20,
        tuft: 22
    };

    // 1. Place Trees in Clumps (6 clumps of 5 + remaining 12)
    var treeClumpCenters = [];
    for (var i = 0; i < 6; i++) {
        var cx = rand(300, 1900);
        var cy = rand(100, 1400);
        treeClumpCenters.push({x: cx, y: cy});
    }

    var placedResources = [];
    var placedCount = 0;

    function tryPlaceResource(kind, count) {
        var placed = 0;
        var attempts = 0;
        var maxAttempts = 500;
        while (placed < count && attempts < maxAttempts) {
            var x = rand(46, 2354); // Within 70px margin of world bounds (2400, 1600)
            var y = rand(46, 1554);
            var isOverlap = false;
            for (var p of placedResources) {
                if (dist(x, y, p.x, p.y) < 46) { // Min 46px apart
                    isOverlap = true;
                    break;
                }
            }

            if (!isOverlap && !isTooClose(x, y)) {
                var yieldVal = (kind === 'tree') ? 3 : (kind === 'rock') ? 3 : (kind === 'bush') ? 2 : 2;
                var newRes = {kind: kind, x: x, y: y, hits: yieldVal, maxHits: yieldVal, yield: yieldVal};
                placedResources.push(newRes);
                placed++;
            }
            attempts++;
        }
        return placedResources;
    }

    // Place all required resources, prioritizing clustering for trees
    var treeCount = 42;
    var treesPlaced = [];

    // Place 6 clumps of 5 (30 trees)
    for (var i = 0; i < 6; i++) {
        var center = treeClumpCenters[i];
        for (var j = 0; j < 5; j++) {
            var x = center.x + rand(-70, 70);
            var y = center.y + rand(-70, 70);

            var isOverlap = false;
            for (var p of placedResources) {
                if (dist(x, y, p.x, p.y) < 46) {
                    isOverlap = true;
                    break;
                }
            }
            if (!isOverlap && !isTooClose(x, y)) {
                var newRes = {kind: 'tree', x: x, y: y, hits: 3, maxHits: 3, yield: 3};
                placedResources.push(newRes);
                treesPlaced.push(newRes);
            }
        }
    }

    // Place remaining 12 trees using general scatter (with retries).
    var remainingTrees = treeCount - treesPlaced.length;
    var treeAttempts = 0;
    while (treesPlaced.length < treeCount && treeAttempts < 800) {
        treeAttempts++;
        var x = rand(46, 2354);
        var y = rand(46, 1554);

        var isOverlap = false;
        for (var p of placedResources) {
            if (dist(x, y, p.x, p.y) < 46) {
                isOverlap = true;
                break;
            }
        }
        if (!isOverlap && !isTooClose(x, y)) {
            var newRes = {kind: 'tree', x: x, y: y, hits: 3, maxHits: 3, yield: 3};
            placedResources.push(newRes);
            treesPlaced.push(newRes);
        }
    }

    // Place Rocks (near North cliffs, y < 500)
    var rockCount = 24;
    var rocksPlaced = [];
    var attempts = 0;
    while (rocksPlaced.length < rockCount && attempts < rockCount * 50) {
        var x = rand(46, 2354);
        var y = rand(46, 499); // North cliff zone
        var isOverlap = false;
        for (var p of placedResources) {
            if (dist(x, y, p.x, p.y) < 46) {
                isOverlap = true;
                break;
            }
        }
        if (!isOverlap && !isTooClose(x, y)) {
            var newRes = {kind: 'rock', x: x, y: y, hits: 3, maxHits: 3, yield: 2};
            placedResources.push(newRes);
            rocksPlaced.push(newRes);
        }
        attempts++;
    }

    // Place Bushes (near Spring 1850, 420)
    var bushCount = 20;
    var bushesPlaced = [];
    attempts = 0;
    while (bushesPlaced.length < bushCount && attempts < bushCount * 50) {
        var x = rand(1850 - 170, 1850 + 170);
        var y = rand(420 - 170, 420 + 170); // Near spring
        var isOverlap = false;
        for (var p of placedResources) {
            if (dist(x, y, p.x, p.y) < 46) {
                isOverlap = true;
                break;
            }
        }
        if (!isOverlap && !isTooClose(x, y)) {
            var newRes = {kind: 'bush', x: x, y: y, hits: 2, maxHits: 2, yield: 2};
            placedResources.push(newRes);
            bushesPlaced.push(newRes);
        }
        attempts++;
    }

    // Place Tufts (General scatter)
    var tuftCount = 22;
    var tuftsPlaced = [];
    attempts = 0;
    while (tuftsPlaced.length < tuftCount && attempts < tuftCount * 50) {
        var x = rand(46, 2354);
        var y = rand(46, 1554);
        var isOverlap = false;
        for (var p of placedResources) {
            if (dist(x, y, p.x, p.y) < 46) {
                isOverlap = true;
                break;
            }
        }
        if (!isOverlap && !isTooClose(x, y)) {
            var newRes = {kind: 'tuft', x: x, y: y, hits: 2, maxHits: 2, yield: 2};
            placedResources.push(newRes);
            tuftsPlaced.push(newRes);
        }
        attempts++;
    }

    resources = placedResources;

    // Notes Placement
    notes.push({id: 'wreck', x: 380, y: 1180, title: "Wreck log — the Kestrel", text: "Day 1. The Kestrel broke on the reef at dawn. I am the only one who made the beach. The isle has wood, stone and berries enough — and wolves after dark. Old Mara's hut stands in the middle of the isle; she trades fair. If I can raise a beacon on the high ground, the dawn ship on Day 6 will see it. — Asha", read: false});
    notes.push({id: 'mara', x: 1140, y: 700, title: "Mara's pinned note", text: "Traveller — the wolves hunt at night and fear fire more than hunger. A campfire keeps them off, a torch keeps them further. Build your beacon before the sixth dawn or the ship sails past and the isle keeps you. — M.", read: false});
    notes.push({id: 'stone', x: 1980, y: 300, title: "Carved stone", text: "THREE STORMS AGO A SHIP CAME. NO FIRE ROSE. NO ONE LEFT. — carved deep, by many hands.", read: false});
    notes.push({id: 'warning', x: 1560, y: 240, title: "Mara's warning, scratched on bark", text: "On the last night the pack will not come for you. It will come for the flame. They know the ship follows fire. Guard the beacon with spear and snare, and if the dark swallows it, feed it wood and light it again. — M.", read: false});

    return {resources: resources, notes: notes, trader: trader, structures: structures, wreck: wreck};
}

function updateWeather(game, dt) {
    var newWeather = 'clear';
    var weatherChanged = false;

    if (game.clock < 8) {
        newWeather = 'fog';
    } else if (game.day === 3 && game.clock >= 30 && game.clock < 70) {
        newWeather = 'rain';
    }

    if (newWeather !== game.weather) {
        var oldWeather = game.weather;
        weatherChanged = true;
        game.weather = newWeather;
        game.weatherT = 0;
        if (newWeather === 'fog') {
            game.log.push("Fog rolls off the sea.");
        } else if (newWeather === 'rain') {
            game.log.push("A storm rolls in — warmth drains faster.");
        } else if (newWeather === 'clear' && oldWeather !== 'clear') {
             game.log.push("The storm passes.");
        }
    }

    game.weatherT += dt;
}

function nearestResource(game, x, y, maxD) {
    var closest = null;
    var best = maxD;
    for (var res of game.world.resources) {
        if (res.hits > 0) {
            var d = dist(x, y, res.x, res.y);
            if (d <= best) {
                closest = res;
                best = d;
            }
        }
    }
    return closest;
}

function nearestInteractable(game, x, y) {
    // Priority: note > trader > resource > structure. All distances are
    // plain pixel distances (dist() returns the distance, not its square).
    for (var note of game.world.notes) {
        if (dist(x, y, note.x, note.y) <= INTERACT_RANGE) {
            return {kind: 'note', note: note};
        }
    }
    if (dist(x, y, game.world.trader.x, game.world.trader.y) <= 90) {
        return {kind: 'trader'};
    }
    var closestResource = nearestResource(game, x, y, GATHER_RANGE);
    if (closestResource) {
        return {kind: 'resource', res: closestResource};
    }
    for (var s of game.world.structures) {
        if (dist(x, y, s.x, s.y) <= 90) {
            return {kind: 'structure', s: s};
        }
    }
    return null;
}

function resourceLabel(kind) {
    if (kind === 'tree') return 'wood';
    if (kind === 'rock') return 'stone';
    if (kind === 'bush') return 'berries';
    if (kind === 'tuft') return 'fibre';
    return '';
}

function resourceYield(res, hasAxe) {
    if (res.kind === 'tree') return hasAxe ? 4 : 2;
    if (res.kind === 'rock') return hasAxe ? 3 : 2;
    if (res.kind === 'bush') return 2;
    if (res.kind === 'tuft') return 2;
    return 0;
}