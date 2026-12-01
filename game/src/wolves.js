function beaconTarget(game) {
    // v2: the lit beacon, if any — the pack's target on the final night.
    for (var i = 0; i < game.world.structures.length; i++) {
        var s = game.world.structures[i];
        if (s.type === 'beacon' && s.lit) return s;
    }
    return null;
}

function spawnWolvesForNight(game) {
    var count = Math.min(game.day, 4);
    var initialWolves = [];
    for (var i = 0; i < count; i++) {
        var wolf = {};
        wolf.x = 0;
        wolf.y = 0;
        wolf.hp = CFG.WOLF_HP;
        wolf.state = 'stalk';
        wolf.t = rand(0, 1);
        wolf.angle = 0;
        wolf.tx = 0;
        wolf.ty = 0;
        wolf.hurtT = 0;
        wolf.howled = false;
        wolf.seed = Math.random();
        // v2 finale: on the last night half the pack goes for the beacon.
        if (game.day >= 5 && beaconTarget(game)) wolf.target = (i % 2 === 0) ? 'beacon' : 'player';
        else wolf.target = 'player';

        var placed = false;
        var attempts = 0;
        while (!placed && attempts < 12) {
            var edge = choice(['top', 'bottom', 'left', 'right']);
            var newX = 0;
            var newY = 0;

            if (edge === 'top') {
                newY = 40;
                newX = rand(40, CFG.WORLD_W - 40);
            } else if (edge === 'bottom') {
                newY = CFG.WORLD_H - 40;
                newX = rand(40, CFG.WORLD_W - 40);
            } else if (edge === 'left') {
                newX = 40;
                newY = rand(40, CFG.WORLD_H - 40);
            } else {
                newX = CFG.WORLD_W - 40;
                newY = rand(40, CFG.WORLD_H - 40);
            }

            if (dist(newX, newY, game.player.x, game.player.y) >= 520) {
                wolf.x = newX;
                wolf.y = newY;
                placed = true;
            }
            attempts++;
        }
        initialWolves.push(wolf);
    }
    game.wolves = initialWolves;
    game.log.push("Howls in the dark — " + count + " wolves hunt tonight.");
    Sfx.howl();
}

function updateWolves(game, dt) {
    if (game.state !== 'playing') return;
    // At dawn, keep running only while wolves are still fleeing off.
    if (!game.isNight && !game.wolves.some(function (w) { return w.state === 'flee'; })) return;

    var nextWolves = [];
    for (var i = 0; i < game.wolves.length; i++) {
        var wolf = game.wolves[i];
        var isAlive = wolf.hp > 0;

        if (!isAlive) continue;

        wolf.hurtT -= dt;

        // v2: traps — an armed trap springs when a wolf steps on it.
        if (wolf.state === 'stalk' || wolf.state === 'windup' || wolf.state === 'lunge') {
            for (var ti = 0; ti < game.world.structures.length; ti++) {
                var tr = game.world.structures[ti];
                if (tr.type === 'trap' && tr.armed && dist(wolf.x, wolf.y, tr.x, tr.y) < TRAP_RADIUS) {
                    tr.armed = false;
                    wolf.state = 'flee'; wolf.t = 2.0;
                    game.stats.wolvesDriven++;
                    game.log.push('A wolf trap snaps — the wolf flees yelping!');
                    Sfx.wolfDie();
                    break;
                }
            }
        }

        var fleeCondition = false;
        // Fire Fear Check
        for (var j = 0; j < game.world.structures.length; j++) {
            var structure = game.world.structures[j];
            if (structure.type === 'campfire' && structure.lit) {
                if (dist(wolf.x, wolf.y, structure.x, structure.y) < CFG.FIRE_RADIUS) {
                    fleeCondition = true;
                    break;
                }
            }
        }
        if (!fleeCondition && game.player.torch && dist(wolf.x, wolf.y, game.player.x, game.player.y) < CFG.TORCH_RADIUS) {
            fleeCondition = true;
        }

        if (fleeCondition) {
            wolf.state = 'flee';
            wolf.t = 2.0;
        }

        if (wolf.state === 'stalk') {
            wolf.t += dt;
            if (wolf.nextAttack === undefined) wolf.nextAttack = rand(3, 6);
            var bcn = (wolf.target === 'beacon') ? beaconTarget(game) : null;
            var targetX, targetY, chaseSpeed = CFG.WOLF_STALK_SPEED;
            if (bcn) {
                // v2 finale: this wolf runs straight for the beacon flame.
                targetX = bcn.x; targetY = bcn.y; chaseSpeed = CFG.WOLF_STALK_SPEED * 1.25;
                if (dist(wolf.x, wolf.y, bcn.x, bcn.y) < 46) {
                    bcn.flame--;
                    wolf.state = 'flee'; wolf.t = 2.0;
                    game.log.push('A wolf mauls the beacon flame! (' + Math.max(0, bcn.flame) + ' flame' + (bcn.flame === 1 ? '' : 's') + ' left)');
                    Sfx.hurt();
                    if (bcn.flame <= 0) {
                        bcn.lit = false;
                        game.message = 'THE WOLVES PUT OUT THE BEACON — rekindle it! (8)';
                        game.messageT = 5;
                        game.log.push('The beacon goes dark. Rekindle it before dawn!');
                    }
                }
            } else {
                // Orbit the player at ~250px: the orbit angle advances steadily.
                wolf.orbit = (wolf.orbit === undefined ? Math.atan2(wolf.y - game.player.y, wolf.x - game.player.x) : wolf.orbit) + 0.45 * (wolf.seed > 0.5 ? 1 : -1) * dt;
                targetX = game.player.x + 250 * Math.cos(wolf.orbit);
                targetY = game.player.y + 250 * Math.sin(wolf.orbit);
            }
            var dx = targetX - wolf.x;
            var dy = targetY - wolf.y;
            var d = Math.sqrt(dx * dx + dy * dy);
            if (d > 1) {
                wolf.x += (dx / d) * chaseSpeed * dt;
                wolf.y += (dy / d) * chaseSpeed * dt;
                wolf.angle = Math.atan2(dy, dx);
            }
            // Gentle separation from other wolves (no removal, no skipped frames).
            for (var j = 0; j < game.wolves.length; j++) {
                if (i === j) continue;
                var other = game.wolves[j];
                var od = dist(wolf.x, wolf.y, other.x, other.y);
                if (od > 0 && od < 40) {
                    wolf.x += (wolf.x - other.x) / od * (40 - od) * 0.1;
                    wolf.y += (wolf.y - other.y) / od * (40 - od) * 0.1;
                }
            }
            // Lunge when the timer is up and the player is close enough.
            // (Beacon-hunters never lunge at the player — the flame is their prey.)
            if (wolf.target !== 'beacon' && wolf.t > wolf.nextAttack && dist(wolf.x, wolf.y, game.player.x, game.player.y) < 420) {
                wolf.state = 'windup';
                wolf.t = 0;
                wolf.tx = game.player.x;
                wolf.ty = game.player.y;
            }

        } else if (wolf.state === 'windup') {
            wolf.t += dt;
            if (wolf.t >= CFG.WOLF_WINDUP) {
                wolf.state = 'lunge';
                wolf.t = 0;
            }
        } else if (wolf.state === 'lunge') {
            var dx = wolf.tx - wolf.x;
            var dy = wolf.ty - wolf.y;
            var d = Math.sqrt(dx * dx + dy * dy);
            if (d > 1) {
                wolf.x += (dx / d) * CFG.WOLF_LUNGE_SPEED * dt;
                wolf.y += (dy / d) * CFG.WOLF_LUNGE_SPEED * dt;
                wolf.angle = Math.atan2(dy, dx);
            }
            wolf.t += dt;
            // Bite the moment the lunge reaches the player, not only at its end.
            if (dist(wolf.x, wolf.y, game.player.x, game.player.y) < 36 && game.player.hurtT <= 0) {
                game.player.hp -= 12;
                game.player.hurtT = 0.9;
                game.log.push("A wolf bites you! -12 health");
                Sfx.hurt();
                var angleToWolf = Math.atan2(wolf.y - game.player.y, wolf.x - game.player.x);
                game.player.x += Math.cos(angleToWolf + Math.PI) * 26;
                game.player.y += Math.sin(angleToWolf + Math.PI) * 26;
                wolf.state = 'recover';
                wolf.t = 0;
            } else if (wolf.t >= 0.55) {
                wolf.state = 'recover';
                wolf.t = 0;
            }
        } else if (wolf.state === 'recover') {
            wolf.t += dt;
            if (wolf.t >= 1.1) {
                wolf.state = 'stalk';
                wolf.t = rand(0, 1);
            }
        } else if (wolf.state === 'flee') {
            var fleeTargetX = game.player.x;
            var fleeTargetY = game.player.y;
            var fleeSpeed = 200;

            // Flee from player, or nearest fire if player isn't the immediate threat source
            var nearestFire = null;
            var minDistToFire = CFG.FIRE_RADIUS + 1;
            for (var j = 0; j < game.world.structures.length; j++) {
                var structure = game.world.structures[j];
                if (structure.type === 'campfire' && structure.lit) {
                    var d = dist(wolf.x, wolf.y, structure.x, structure.y);
                    if (d < minDistToFire) {
                        minDistToFire = d;
                        nearestFire = structure;
                    }
                }
            }

            if (nearestFire) {
                fleeTargetX = nearestFire.x;
                fleeTargetY = nearestFire.y;
            }

            var dx = wolf.x - fleeTargetX;
            var dy = wolf.y - fleeTargetY;
            var d = Math.sqrt(dx * dx + dy * dy);

            if (d > 1) {
                wolf.x += (dx / d) * fleeSpeed * dt;
                wolf.y += (dy / d) * fleeSpeed * dt;
            }

            wolf.t -= dt;
            if (wolf.t <= 0) {
                wolf.state = 'stalk';
                wolf.t = rand(0, 1);
            }

            // Check if driven away
            if (d > 760) {
                // This wolf will be filtered out below as it is effectively 'dead' from the game state perspective
                // We handle removal in the final filtering loop to ensure consistent log/stats updates
                wolf.state = 'driven';
            }
        }
        // 'dead' state is handled externally by hurtWolf

        // Clamp bounds (24px margin)
        wolf.x = clamp(wolf.x, 24, CFG.WORLD_W - 24);
        wolf.y = clamp(wolf.y, 24, CFG.WORLD_H - 24);

        if (wolf.state !== 'dead' && wolf.state !== 'driven') {
            nextWolves.push(wolf);
        } else if (wolf.state === 'driven') {
            game.stats.wolvesDriven++;
            game.log.push("You drive a wolf off into the dark.");
            Sfx.wolfDie();
        }
    }
    game.wolves = nextWolves;
}

function hurtWolf(game, wolf, dmg, fromX, fromY) {
    wolf.hp -= dmg;
    wolf.hurtT = 0.45;
    // Knock wolf 46px away from impact point
    var dx = wolf.x - fromX;
    var dy = wolf.y - fromY;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0) {
        wolf.x += (dx / d) * 46;
        wolf.y += (dy / d) * 46;
    }
    wolf.state = 'flee';
    wolf.t = 1.6;

    if (wolf.hp <= 0) {
        game.wolves = game.wolves.filter(function(w) { return w !== wolf; });
        game.stats.wolvesDriven++;
        game.log.push("You drive a wolf off into the dark.");
        Sfx.wolfDie();
    }
}

function dawnWolvesFlee(game) {
    if (game.wolves.length === 0) return;
    game.log.push("Dawn breaks — the wolves melt back into the trees.");
    game.wolves.forEach(function(wolf) {
        if (wolf.hp > 0) {
            wolf.state = 'flee';
            wolf.t = 3.0;
        }
    });
}

function wolfThreat(game) {
    var count = game.wolves.length;
    var nearestDist = 9999;

    if (count > 0) {
        for (var i = 0; i < count; i++) {
            var wolf = game.wolves[i];
            var d = dist(game.player.x, game.player.y, wolf.x, wolf.y);
            if (d < nearestDist) {
                nearestDist = d;
            }
        }
    }
    return {count: count, nearest: nearestDist};
}