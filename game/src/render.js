// EMBERFALL ISLE — all canvas drawing: world, night lighting, HUD, screens.
// Classic script: drawGame / drawHUD / drawTitle / drawEndScreen /
// drawTradePanel / drawNotePanel are globals called by main.js.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  var words = String(text).split(' ');
  var lines = [], line = '';
  for (var i = 0; i < words.length; i++) {
    var test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = words[i]; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// Deterministic pseudo-random from an index — stable across frames.
function prand(i, salt) {
  var s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function hasImage(img) { return img && img.complete && img.naturalWidth > 0; }

var _darkCanvas = null;
function nightOverlay(ctx, game, alpha) {
  if (!_darkCanvas) { _darkCanvas = document.createElement('canvas'); _darkCanvas.width = VIEW_W; _darkCanvas.height = VIEW_H; }
  var d = _darkCanvas.getContext('2d');
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, VIEW_W, VIEW_H);
  d.fillStyle = 'rgba(5,9,26,' + alpha + ')';
  d.fillRect(0, 0, VIEW_W, VIEW_H);
  d.globalCompositeOperation = 'destination-out';
  function hole(wx, wy, r) {
    var sx = wx - game.camera.x, sy = wy - game.camera.y;
    if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) return;
    var g = d.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.beginPath(); d.arc(sx, sy, r, 0, Math.PI * 2); d.fill();
  }
  hole(game.player.x, game.player.y, game.player.torch ? 210 : 165);
  for (var i = 0; i < game.world.structures.length; i++) {
    var s = game.world.structures[i];
    if (s.type === 'campfire' && s.lit) hole(s.x, s.y, FIRE_RADIUS);
    if (s.type === 'beacon' && s.lit) hole(s.x, s.y - 60, 280);
  }
  ctx.drawImage(_darkCanvas, 0, 0);
}

function drawGame(ctx, game) {
  ctx.fillStyle = '#16324a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.translate(-game.camera.x, -game.camera.y);

  // Ground: painted island, or a grass gradient fallback.
  if (hasImage(game.images.ground)) ctx.drawImage(game.images.ground, 0, 0, WORLD_W, WORLD_H);
  else {
    var gg = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    gg.addColorStop(0, '#5d8a4a'); gg.addColorStop(1, '#476b38');
    ctx.fillStyle = gg; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
  // Sandy beach ring.
  ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 46;
  ctx.strokeRect(23, 23, WORLD_W - 46, WORLD_H - 46);
  // Freshwater spring.
  ctx.beginPath(); ctx.ellipse(1850, 420, 90, 55, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3f8fbf'; ctx.fill();
  ctx.strokeStyle = 'rgba(190,230,250,0.8)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(1850, 420, 62, 34, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(140,205,240,0.55)'; ctx.fill();

  // Wreck of the Kestrel.
  var w = game.world.wreck;
  if (w) {
    ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(0.12);
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-55, -18, 110, 36);
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(-40, -26, 80, 12);
    ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, -20); ctx.lineTo(55, -95); ctx.stroke();
    ctx.fillStyle = '#795548';
    ctx.fillRect(-85, -6, 20, 20); ctx.fillRect(62, 8, 20, 20); ctx.fillRect(-70, 22, 16, 16);
    ctx.restore();
  }

  // Resources.
  for (var ri = 0; ri < game.world.resources.length; ri++) {
    var res = game.world.resources[ri];
    var rx = res.x, ry = res.y;
    if (rx < game.camera.x - 80 || rx > game.camera.x + VIEW_W + 80 || ry < game.camera.y - 80 || ry > game.camera.y + VIEW_H + 80) continue;
    if (res.kind === 'tree') {
      if (res.hits <= 0) {
        ctx.fillStyle = '#8d6e63';
        ctx.beginPath(); ctx.arc(rx, ry, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a1887f'; ctx.beginPath(); ctx.arc(rx, ry, 5, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      var sway = Math.sin(game.time * 1.4 + ri) * 2.5;
      ctx.fillStyle = '#8d6e63'; ctx.fillRect(rx - 4 + sway * 0.4, ry - 2, 8, 18);
      var cr = 15 + (res.hits / res.maxHits) * 6;
      ctx.fillStyle = '#2e6b34';
      ctx.beginPath(); ctx.arc(rx + sway, ry - 18, cr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f8f46';
      ctx.beginPath(); ctx.arc(rx + sway - 4, ry - 24, cr * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#67b26a';
      ctx.beginPath(); ctx.arc(rx + sway - 7, ry - 28, cr * 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (res.kind === 'rock') {
      ctx.fillStyle = res.hits > 0 ? '#9aa0a6' : '#7d838a';
      ctx.beginPath();
      ctx.moveTo(rx - 16, ry + 12); ctx.lineTo(rx - 6, ry - 14); ctx.lineTo(rx + 12, ry - 16);
      ctx.lineTo(rx + 20, ry + 4); ctx.lineTo(rx + 6, ry + 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.moveTo(rx - 6, ry - 14); ctx.lineTo(rx + 12, ry - 16); ctx.lineTo(rx + 4, ry - 2); ctx.closePath(); ctx.fill();
      if (res.hits <= 0) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rx - 14, ry - 8); ctx.lineTo(rx + 14, ry + 8); ctx.stroke(); }
    } else if (res.kind === 'bush') {
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath(); ctx.arc(rx, ry, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#388e3c';
      ctx.beginPath(); ctx.arc(rx - 6, ry - 6, 13, 0, Math.PI * 2); ctx.fill();
      var berries = Math.max(0, Math.round((res.hits / res.maxHits) * 5));
      for (var bi = 0; bi < berries; bi++) {
        var bx = rx + (prand(ri * 7 + bi, 3) - 0.5) * 30;
        var by = ry + (prand(ri * 7 + bi, 11) - 0.5) * 26;
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (res.kind === 'tuft') {
      ctx.strokeStyle = res.hits > 0 ? '#c0ca33' : '#8d9b2d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (var ti = 0; ti < 5; ti++) {
        var a = prand(ri * 5 + ti, 5) * Math.PI * 2;
        var len = 13 + prand(ri * 5 + ti, 9) * 10;
        ctx.beginPath(); ctx.moveTo(rx, ry);
        ctx.lineTo(rx + Math.cos(a) * len, ry + Math.sin(a) * len - 4); ctx.stroke();
      }
    }
  }

  // Structures.
  for (var si = 0; si < game.world.structures.length; si++) {
    var st = game.world.structures[si], sx = st.x, sy = st.y;
    if (st.type === 'campfire') {
      ctx.fillStyle = '#8d9b9b';
      for (var ci = 0; ci < 7; ci++) {
        var ca = ci * Math.PI * 2 / 7;
        ctx.beginPath(); ctx.arc(sx + Math.cos(ca) * 24, sy + Math.sin(ca) * 24, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#795548'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx - 16, sy + 8); ctx.lineTo(sx + 16, sy - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx - 16, sy - 6); ctx.lineTo(sx + 16, sy + 8); ctx.stroke();
      if (st.lit) {
        var fl = 26 + Math.sin(game.time * 7 + si) * 5;
        var glow = ctx.createRadialGradient(sx, sy - 8, 4, sx, sy - 8, 90);
        glow.addColorStop(0, 'rgba(255,150,40,0.45)'); glow.addColorStop(1, 'rgba(255,150,40,0)');
        ctx.fillStyle = glow; ctx.fillRect(sx - 90, sy - 98, 180, 180);
        ctx.fillStyle = '#ff8c1a';
        ctx.beginPath(); ctx.moveTo(sx, sy - 6); ctx.quadraticCurveTo(sx - 13, sy - 22, sx, sy - 10 - fl); ctx.quadraticCurveTo(sx + 13, sy - 22, sx, sy - 6); ctx.fill();
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.quadraticCurveTo(sx - 7, sy - 14, sx, sy - 8 - fl * 0.55); ctx.quadraticCurveTo(sx + 7, sy - 14, sx, sy - 4); ctx.fill();
      }
    } else if (st.type === 'shelter') {
      ctx.fillStyle = '#8d6e63';
      ctx.beginPath(); ctx.moveTo(sx, sy - 44); ctx.lineTo(sx - 34, sy + 6); ctx.lineTo(sx + 34, sy + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6d4c41';
      ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(sx - 14, sy + 26); ctx.lineTo(sx + 14, sy + 26); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy - 44); ctx.lineTo(sx, sy - 58); ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.moveTo(sx, sy - 58); ctx.lineTo(sx + 14, sy - 53); ctx.lineTo(sx, sy - 48); ctx.closePath(); ctx.fill();
    } else if (st.type === 'trap') {
      // v2 wolf trap: rope snare ring + stakes. Sprung traps sag grey.
      ctx.strokeStyle = st.armed ? '#c0ca33' : '#8d9b2d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#8d6e63';
      for (var tri = 0; tri < 4; tri++) {
        var ta = tri * Math.PI / 2 + 0.4;
        ctx.fillRect(sx + Math.cos(ta) * 20 - 2, sy + Math.sin(ta) * 20 - 2, 4, 4);
      }
      if (st.armed) {
        ctx.fillStyle = '#ffd682'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('TRAP', sx, sy - 24);
        ctx.textAlign = 'left';
      }
    } else if (st.type === 'beacon') {
      ctx.fillStyle = '#8d9b9b'; ctx.fillRect(sx - 26, sy - 2, 52, 22);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(sx - 18, sy - 78, 8, 80); ctx.fillRect(sx + 10, sy - 78, 8, 80);
      ctx.fillRect(sx - 26, sy - 52, 52, 6); ctx.fillRect(sx - 22, sy - 76, 44, 6);
      ctx.fillStyle = '#6d4c41'; ctx.fillRect(sx - 24, sy - 84, 48, 8);
      if (st.lit) {
        var bg = ctx.createRadialGradient(sx, sy - 100, 6, sx, sy - 100, 240);
        bg.addColorStop(0, 'rgba(255,240,150,0.6)'); bg.addColorStop(1, 'rgba(255,240,150,0)');
        ctx.fillStyle = bg; ctx.fillRect(sx - 240, sy - 340, 480, 480);
        var bf = 34 + Math.sin(game.time * 6) * 6;
        ctx.fillStyle = '#ff8c1a';
        ctx.beginPath(); ctx.moveTo(sx, sy - 84); ctx.quadraticCurveTo(sx - 16, sy - 106, sx, sy - 84 - bf); ctx.quadraticCurveTo(sx + 16, sy - 106, sx, sy - 84); ctx.fill();
        ctx.fillStyle = '#fff176';
        ctx.beginPath(); ctx.moveTo(sx, sy - 84); ctx.quadraticCurveTo(sx - 8, sy - 98, sx, sy - 84 - bf * 0.6); ctx.quadraticCurveTo(sx + 8, sy - 98, sx, sy - 84); ctx.fill();
        for (var pi = 0; pi < 3; pi++) {
          var ph = (game.time * 22 + pi * 34) % 110;
          ctx.fillStyle = 'rgba(200,200,200,' + (0.5 - ph / 240) + ')';
          ctx.beginPath(); ctx.arc(sx + Math.sin(ph * 0.1 + pi) * 12, sy - 130 - ph, 9 + ph * 0.08, 0, Math.PI * 2); ctx.fill();
        }
        // v2: flame charges — the pack mauls them off on the final night.
        if (st.flame !== undefined) {
          for (var fpi = 0; fpi < BEACON_FLAME; fpi++) {
            ctx.fillStyle = fpi < st.flame ? '#ff8c1a' : 'rgba(255,255,255,0.25)';
            ctx.beginPath(); ctx.arc(sx - 18 + fpi * 18, sy - 108, 6, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
  }

  // Lore notes: small paper scraps with a gold "!" — read them with E.
  for (var ni = 0; ni < game.world.notes.length; ni++) {
    var note = game.world.notes[ni];
    ctx.fillStyle = note.read ? '#cbbd9a' : '#f3e6c8';
    rr(ctx, note.x - 11, note.y - 14, 22, 28, 3); ctx.fill();
    ctx.strokeStyle = '#8d7d5a'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#b8860b'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('!', note.x, note.y + 7);
    ctx.textAlign = 'left';
  }

  // Trader hut + Old Mara.
  var tr = game.world.trader;
  ctx.fillStyle = '#8d6e63'; ctx.fillRect(tr.x - 44, tr.y - 34, 88, 62);
  ctx.fillStyle = '#5d4037';
  ctx.beginPath(); ctx.moveTo(tr.x - 52, tr.y - 34); ctx.lineTo(tr.x, tr.y - 62); ctx.lineTo(tr.x + 52, tr.y - 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffca28'; ctx.fillRect(tr.x - 34, tr.y - 22, 16, 14);
  ctx.fillStyle = '#4e342e'; ctx.fillRect(tr.x + 8, tr.y - 14, 20, 42);
  ctx.fillStyle = '#8d6e63'; ctx.fillRect(tr.x + 30, tr.y - 66, 10, 22);
  ctx.fillStyle = 'rgba(200,200,200,0.55)';
  ctx.beginPath(); ctx.arc(tr.x + 35, tr.y - 74, 7, 0, Math.PI * 2); ctx.fill();
  // Mara herself, beside the door.
  var mx = tr.x + 62, my = tr.y + 22;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(mx, my + 14, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6a4a8f';
  ctx.beginPath(); ctx.moveTo(mx, my - 16); ctx.lineTo(mx - 13, my + 14); ctx.lineTo(mx + 13, my + 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5d2b1'; ctx.beginPath(); ctx.arc(mx, my - 20, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfcfcf'; ctx.beginPath(); ctx.arc(mx, my - 24, 8, Math.PI, Math.PI * 2); ctx.fill();

  // Player.
  var p = game.player;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
  var bob = p.moving ? Math.sin(p.walkT) * 2 : 0;
  var ang = Math.atan2(p.dirY, p.dirX);
  // Backpack (behind, opposite facing).
  ctx.fillStyle = '#795548';
  rr(ctx, p.x - Math.cos(ang) * 12 - 9, p.y - Math.sin(ang) * 12 - 7 + bob * 0.4, 18, 14, 4); ctx.fill();
  // Cloak body.
  ctx.fillStyle = p.hurtT > 0 ? '#e57373' : '#008080';
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#00695c';
  ctx.beginPath(); ctx.arc(p.x, p.y + bob + 4, 11, 0, Math.PI); ctx.fill();
  // Head + hair.
  ctx.fillStyle = '#f5d2b1'; ctx.beginPath(); ctx.arc(p.x, p.y - 14 + bob, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(p.x, p.y - 15 + bob, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  // Spear (v2) or axe in hand.
  if (p.spear) {
    ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(ang);
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(38, 4); ctx.stroke();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath(); ctx.moveTo(38, -2); ctx.lineTo(50, 4); ctx.lineTo(38, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (p.axe) {
    ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(ang);
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(24, 4); ctx.stroke();
    ctx.fillStyle = '#b0bec5'; ctx.fillRect(22, -2, 9, 12);
    ctx.restore();
  }
  // Torch flame.
  if (p.torch) {
    var tx2 = p.x + Math.cos(ang) * 20, ty2 = p.y + Math.sin(ang) * 20 + bob;
    var tg = ctx.createRadialGradient(tx2, ty2, 2, tx2, ty2, 26);
    tg.addColorStop(0, 'rgba(255,180,60,0.8)'); tg.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(tx2, ty2, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath(); ctx.moveTo(tx2, ty2 + 4); ctx.quadraticCurveTo(tx2 - 6, ty2 - 6, tx2, ty2 - 12 - Math.sin(game.time * 9) * 2); ctx.quadraticCurveTo(tx2 + 6, ty2 - 6, tx2, ty2 + 4); ctx.fill();
  }
  // Axe swing arc.
  if (p.swingT > 0) {
    var sw = 1 - p.swingT / SWING_TIME;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 - sw * 0.6) + ')';
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(p.x, p.y, 52, ang - SWING_ARC / 2 + sw * SWING_ARC, ang - SWING_ARC / 2 + sw * SWING_ARC + 0.9); ctx.stroke();
  }
  // Gathering progress ring.
  if (p.gatherTarget && p.gatherT > 0) {
    var gt = p.gatherTarget, max = p.axe ? 0.28 : GATHER_TIME;
    ctx.strokeStyle = 'rgba(255,214,130,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(gt.x, gt.y - 24, 16, -Math.PI / 2, -Math.PI / 2 + (1 - p.gatherT / max) * Math.PI * 2); ctx.stroke();
  }

  // Wolves.
  for (var wi = 0; wi < game.wolves.length; wi++) {
    var wolf = game.wolves[wi];
    var wx = wolf.x, wy = wolf.y;
    var wa = wolf.angle || 0;
    var crouch = wolf.state === 'windup' ? 0.72 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(wx, wy + 12, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(wa); ctx.scale(1, crouch);
    ctx.fillStyle = wolf.hurtT > 0 ? '#9e9e9e' : '#4a4a52';
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, -2); ctx.lineTo(34, 0); ctx.lineTo(26, 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(17, -16); ctx.lineTo(21, -7); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(17, 16); ctx.lineTo(21, 7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-30, Math.sin(game.time * 6 + wi) * 5); ctx.stroke();
    ctx.restore();
    // Eyes (world-space, after restore).
    var ex = Math.cos(wa), ey = Math.sin(wa);
    ctx.fillStyle = game.isNight ? '#ffe135' : '#ffb300';
    ctx.beginPath(); ctx.arc(wx + ex * 22 - ey * 4, wy + ey * 22 + ex * 4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(wx + ex * 22 + ey * 4, wy + ey * 22 - ex * 4, 2.2, 0, Math.PI * 2); ctx.fill();
    // Windup telegraph: red dashed line toward the player.
    if (wolf.state === 'windup') {
      ctx.strokeStyle = 'rgba(229,57,53,' + (0.5 + 0.4 * Math.sin(game.time * 14)) + ')';
      ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(game.player.x, game.player.y); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Wolf HP pips when hurt.
    if (wolf.hp < WOLF_HP) {
      for (var hi = 0; hi < WOLF_HP; hi++) {
        ctx.fillStyle = hi < wolf.hp ? '#e5484d' : 'rgba(255,255,255,0.25)';
        ctx.fillRect(wx - 12 + hi * 9, wy - 26, 7, 4);
      }
    }
  }

  // Floating pickup texts.
  ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
  for (var fi = 0; fi < game.floaters.length; fi++) {
    var f = game.floaters[fi];
    ctx.globalAlpha = clamp(1.1 - f.t, 0, 1);
    ctx.fillStyle = f.color || '#ffd682';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';

  ctx.restore();

  // Stars + night darkness (view space).
  if (game.isNight) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (var sti = 0; sti < 60; sti++) {
      var sx2 = prand(sti, 21) * VIEW_W, sy2 = prand(sti, 33) * VIEW_H * 0.6;
      ctx.globalAlpha = 0.3 + 0.5 * prand(sti, 47);
      ctx.fillRect(sx2, sy2, 2, 2);
    }
    ctx.globalAlpha = 1;
    nightOverlay(ctx, game, 0.8);
    // Threat markers readable through the dark: glowing eyes + windup line.
    for (var wi2 = 0; wi2 < game.wolves.length; wi2++) {
      var w2 = game.wolves[wi2];
      var wx2 = w2.x - game.camera.x, wy2 = w2.y - game.camera.y;
      if (wx2 < -40 || wx2 > VIEW_W + 40 || wy2 < -40 || wy2 > VIEW_H + 40) continue;
      if (w2.state === 'windup') {
        ctx.strokeStyle = 'rgba(229,57,53,' + (0.55 + 0.4 * Math.sin(game.time * 14)) + ')';
        ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(wx2, wy2);
        ctx.lineTo(game.player.x - game.camera.x, game.player.y - game.camera.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      var ex2 = Math.cos(w2.angle || 0), ey2 = Math.sin(w2.angle || 0);
      ctx.fillStyle = '#ffe135';
      ctx.beginPath(); ctx.arc(wx2 + ex2 * 22 - ey2 * 4, wy2 + ey2 * 22 + ex2 * 4, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(wx2 + ex2 * 22 + ey2 * 4, wy2 + ey2 * 22 - ex2 * 4, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (game.clock > DAY_PART - 4 && game.clock < DAY_PART) {
    nightOverlay(ctx, game, 0.3);
  }

  // Weather (view space).
  if (game.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,200,230,0.4)'; ctx.lineWidth = 1.5;
    for (var ri2 = 0; ri2 < 90; ri2++) {
      var rx2 = (prand(ri2, 61) * (VIEW_W + 100) + game.time * 260) % (VIEW_W + 100) - 50;
      var ry2 = (prand(ri2, 77) * VIEW_H + game.time * 520) % VIEW_H;
      ctx.beginPath(); ctx.moveTo(rx2, ry2); ctx.lineTo(rx2 - 7, ry2 + 16); ctx.stroke();
    }
  } else if (game.weather === 'fog') {
    var fg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    fg.addColorStop(0, 'rgba(220,228,235,0)'); fg.addColorStop(1, 'rgba(220,228,235,0.34)');
    ctx.fillStyle = fg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, 6); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x + 1, y + 1, Math.max(4, (w - 2) * clamp(frac, 0, 1)), h - 2, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 6, y + h - 4);
  ctx.textAlign = 'left';
}

function drawHUD(ctx, game) {
  if (game.state !== 'playing' && game.state !== 'paused' && game.state !== 'trade' && game.state !== 'note') return;
  game.ui.craftRects = [];
  game.ui.tradeRects = [];
  game.ui.questRect = null;
  var panel = 'rgba(12,18,26,0.78)';
  var border = 'rgba(255,214,130,0.5)';

  // Top-left: day, dial, clock, weather, vitals.
  ctx.fillStyle = panel; rr(ctx, 14, 12, 302, 122, 8); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 1; rr(ctx, 14, 12, 302, 122, 8); ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('DAY ' + game.day + ' / ' + TOTAL_DAYS, 26, 38);
  // Sun/moon dial.
  var cx = 268, cy = 40, cr = 20;
  ctx.strokeStyle = 'rgba(255,233,184,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, cr, Math.PI, 0); ctx.stroke();
  var da = Math.PI + (game.clock / DAY_LEN) * Math.PI;
  var dx = cx + Math.cos(da) * cr, dy = cy - Math.sin(da) * cr;
  ctx.fillStyle = game.isNight ? '#e8eaf6' : '#ffca28';
  ctx.beginPath(); ctx.arc(dx, dy, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b8'; ctx.font = '13px sans-serif';
  ctx.fillText(fmtClock(game.clock) + (game.isNight ? '  ·  NIGHT' : '  ·  DAY'), 26, 62);
  ctx.fillStyle = game.weather === 'rain' ? '#9fc3e8' : game.weather === 'fog' ? '#cfd8dc' : '#a5d6a7';
  ctx.fillText(game.weather === 'rain' ? 'STORM' : game.weather === 'fog' ? 'FOG' : 'CLEAR', 196, 62);
  var p = game.player;
  bar(ctx, 26, 70, 278, 14, p.hp / 100, '#e5484d', 'HEALTH', Math.ceil(p.hp) + '/100');
  bar(ctx, 26, 88, 278, 14, p.hunger / 100, '#f5a524', 'HUNGER', Math.ceil(p.hunger) + '/100');
  bar(ctx, 26, 106, 278, 14, p.warmth / 100, '#4da3ff', 'WARMTH', Math.ceil(p.warmth) + '/100');

  // Top-right: objectives.
  var oh = 30 + game.objectives.length * 19 + 8;
  ctx.fillStyle = panel; rr(ctx, VIEW_W - 318, 12, 304, oh, 8); ctx.fill();
  ctx.strokeStyle = border; rr(ctx, VIEW_W - 318, 12, 304, oh, 8); ctx.stroke();
  ctx.fillStyle = '#ffd682'; ctx.font = 'bold 13px sans-serif';
  ctx.fillText('SURVIVE — OBJECTIVES', VIEW_W - 306, 32);
  ctx.font = '12px sans-serif';
  for (var oi = 0; oi < game.objectives.length; oi++) {
    var o = game.objectives[oi];
    ctx.fillStyle = o.done ? '#81c784' : '#ffe9b8';
    ctx.fillText((o.done ? '✓ ' : '○ ') + o.text, VIEW_W - 306, 52 + oi * 19);
  }

  // Top-centre threat / storm banner.
  var threat = wolfThreat(game);
  if (game.state === 'playing') {
    if (game.isNight && threat.count > 0) {
      var pulse = 0.65 + 0.35 * Math.sin(game.time * 6);
      ctx.fillStyle = 'rgba(139,0,0,' + (0.75 * pulse + 0.15) + ')';
      rr(ctx, VIEW_W / 2 - 170, 14, 340, 30, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⚠ WOLVES CLOSE — ' + threat.count + ' HUNTING', VIEW_W / 2, 34);
      ctx.textAlign = 'left';
    } else if (game.weather === 'rain') {
      ctx.fillStyle = 'rgba(120,90,10,0.85)';
      rr(ctx, VIEW_W / 2 - 170, 14, 340, 30, 8); ctx.fill();
      ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('STORM — WARMTH DRAINS FAST', VIEW_W / 2, 34);
      ctx.textAlign = 'left';
    }
  }

  // Top-left, under the vitals: inventory (two lines so nothing is ever cut off).
  // (v2: the 7-item craft bar now fills the bottom centre, so the pack moved up.)
  var inv = game.inv;
  var line1 = 'WOOD ' + inv.wood + '   STONE ' + inv.stone + '   BERRIES ' + inv.berries + '   FIBRE ' + inv.fiber;
  var line2 = '';
  if (inv.bandage > 0) line2 += 'BANDAGE ' + inv.bandage + '   ';
  if (inv.meal > 0) line2 += 'MEAL ' + inv.meal + '   ';
  if (inv.stew > 0) line2 += 'STEW ' + inv.stew;
  if (!line2) line2 = 'Q eat · R bandage';
  if (game.player.charm) line2 = 'EMBER CHARM ✓   ' + line2;
  ctx.fillStyle = panel; rr(ctx, 14, 140, 372, 48, 8); ctx.fill();
  ctx.strokeStyle = border; rr(ctx, 14, 140, 372, 48, 8); ctx.stroke();
  ctx.fillStyle = '#ffd682'; ctx.font = 'bold 11px sans-serif';
  ctx.fillText('PACK', 26, 156);
  ctx.fillStyle = '#ffe9b8'; ctx.font = '13px sans-serif';
  ctx.fillText(line1, 74, 156);
  ctx.fillStyle = inv.bandage + inv.meal + inv.stew > 0 || game.player.charm ? '#ffd682' : 'rgba(255,233,184,0.6)';
  ctx.font = '12px sans-serif';
  ctx.fillText(line2, 26, 175);

  // Bottom-centre: craft bar. (Rekindle only shows while the beacon is out.)
  var visibleRecipes = [];
  for (var vi = 0; vi < RECIPES.length; vi++) {
    if (RECIPES[vi].needsBeaconOut && !beaconOut(game)) continue;
    visibleRecipes.push(RECIPES[vi]);
  }
  var bw = 104, gap = 6, total = visibleRecipes.length * bw + (visibleRecipes.length - 1) * gap;
  var bx = (VIEW_W - total) / 2, by = VIEW_H - 62;
  ctx.fillStyle = panel; rr(ctx, bx - 10, by - 6, total + 20, 60, 8); ctx.fill();
  ctx.strokeStyle = border; rr(ctx, bx - 10, by - 6, total + 20, 60, 8); ctx.stroke();
  for (var ci = 0; ci < visibleRecipes.length; ci++) {
    var r = visibleRecipes[ci];
    var rx = bx + ci * (bw + gap);
    var ok = canCraft(game, r.id), done = recipeDone(game, r.id);
    ctx.fillStyle = done ? 'rgba(90,140,90,0.55)' : ok ? 'rgba(46,110,46,0.85)' : 'rgba(70,70,70,0.85)';
    rr(ctx, rx, by, bw, 48, 6); ctx.fill();
    ctx.strokeStyle = done ? '#81c784' : ok ? '#ffd682' : 'rgba(255,255,255,0.25)';
    rr(ctx, rx, by, bw, 48, 6); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('[' + r.key + '] ' + (done ? '✓ ' : '') + r.name, rx + bw / 2, by + 18);
    ctx.fillStyle = '#ffe9b8'; ctx.font = '11px sans-serif';
    ctx.fillText(costText(r.cost), rx + bw / 2, by + 35);
    ctx.textAlign = 'left';
    game.ui.craftRects.push({ x: rx, y: by, w: bw, h: 48, id: r.id });
  }

  // Bottom-right: event log.
  ctx.fillStyle = panel; rr(ctx, VIEW_W - 348, VIEW_H - 152, 334, 82, 8); ctx.fill();
  ctx.strokeStyle = border; rr(ctx, VIEW_W - 348, VIEW_H - 152, 334, 82, 8); ctx.stroke();
  ctx.font = '12px sans-serif';
  var logs = game.log.slice(-4);
  for (var li = 0; li < logs.length; li++) {
    ctx.fillStyle = li === logs.length - 1 ? '#ffe9b8' : 'rgba(255,233,184,0.55)';
    ctx.fillText(logs[li].length > 56 ? logs[li].slice(0, 56) + '…' : logs[li], VIEW_W - 336, VIEW_H - 132 + li * 18);
  }

  // Context prompt pill.
  if (game.prompt && game.state === 'playing') {
    ctx.font = 'bold 15px sans-serif';
    var pw = ctx.measureText(game.prompt).width + 28;
    ctx.fillStyle = 'rgba(12,18,26,0.85)';
    rr(ctx, VIEW_W / 2 - pw / 2, VIEW_H - 96, pw, 30, 15); ctx.fill();
    ctx.strokeStyle = '#ffd682'; rr(ctx, VIEW_W / 2 - pw / 2, VIEW_H - 96, pw, 30, 15); ctx.stroke();
    ctx.fillStyle = '#ffd682'; ctx.textAlign = 'center';
    ctx.fillText(game.prompt, VIEW_W / 2, VIEW_H - 76);
    ctx.textAlign = 'left';
  }

  // Message banner.
  if (game.message && game.messageT > 0) {
    ctx.globalAlpha = clamp(game.messageT, 0, 1);
    ctx.fillStyle = '#ffd682'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW_W / 2, 118);
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }

  // Controls hint.
  ctx.fillStyle = 'rgba(255,233,184,0.65)'; ctx.font = '11px sans-serif';
  ctx.fillText('WASD move · E gather / talk · SPACE swing axe · Q eat · R bandage · 1–8 craft · ESC pause', 16, VIEW_H - 70);
}

function drawTitle(ctx, game) {
  if (hasImage(game.images.title)) ctx.drawImage(game.images.title, 0, 0, VIEW_W, VIEW_H);
  else {
    var g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#1c2f4a'); g.addColorStop(1, '#0a1420');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.fillStyle = 'rgba(8,12,20,0.5)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL ISLE', VIEW_W / 2, 185);
  ctx.fillStyle = '#ffd682'; ctx.fillRect(VIEW_W / 2 - 190, 200, 380, 3);
  ctx.fillStyle = '#fff'; ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Shipwrecked. Five nights. One beacon. Catch the dawn ship.', VIEW_W / 2, 238);
  ctx.fillStyle = 'rgba(12,18,26,0.8)';
  rr(ctx, VIEW_W / 2 - 330, 268, 660, 132, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,130,0.5)'; rr(ctx, VIEW_W / 2 - 330, 268, 660, 132, 10); ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.font = '15px sans-serif';
  var story = 'You are Asha, cartographer of the wrecked Kestrel. Gather wood, stone, berries and fibre. Raise a campfire, craft an axe and a spear, set wolf traps — and before the sixth dawn, raise the signal beacon so the rescue ship sees you. The wolves hunt at night, and on the last night they come for the flame itself. Old Mara has an errand for you.';
  var lines = wrapText(ctx, story, 620);
  for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], VIEW_W / 2, 296 + i * 21);
  ctx.fillStyle = '#cfd8dc'; ctx.font = '14px sans-serif';
  ctx.fillText('WASD / arrows — move  ·  E — gather & talk  ·  SPACE — swing axe / spear  ·  Q — eat  ·  R — bandage  ·  1–8 — craft  ·  Mouse — craft & trade', VIEW_W / 2, 452);
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(game.time * 4);
  ctx.fillStyle = '#ffd682'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO BEGIN', VIEW_W / 2, 540);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,233,184,0.8)'; ctx.font = '13px sans-serif';
  ctx.fillText('Survive 5 nights  ·  Build the beacon  ·  Beware the wolves', VIEW_W / 2, 640);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, game, won) {
  if (won && hasImage(game.images.title)) {
    ctx.globalAlpha = 0.35;
    ctx.drawImage(game.images.title, 0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(8,12,20,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(12,18,26,0.9)';
  rr(ctx, 340, 130, 600, 440, 12); ctx.fill();
  ctx.strokeStyle = won ? '#ffd682' : '#e5484d'; ctx.lineWidth = 2;
  rr(ctx, 340, 130, 600, 440, 12); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd682' : '#e5484d';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(won ? 'RESCUED AT DAWN' : 'THE ISLE KEEPS YOU', VIEW_W / 2, 200);
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'italic 17px Georgia, serif';
  var sub = won ? 'The dawn ship saw your beacon. Asha sails home.' : ((game.endStats && game.endStats.cause) || 'Your strength gave out on Emberfall Isle.');
  var sl = wrapText(ctx, sub, 520);
  for (var i = 0; i < sl.length; i++) ctx.fillText(sl[i], VIEW_W / 2, 236 + i * 22);
  var es = game.endStats || { daysSurvived: 0, woodGathered: 0, stoneGathered: 0, wolvesDriven: 0, notesRead: 0, tradesMade: 0 };
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#fff';
  var rows = [
    'Nights survived:  ' + es.daysSurvived + ' / 5',
    'Wood gathered:  ' + es.woodGathered + '      Stone gathered:  ' + es.stoneGathered,
    'Wolves driven off:  ' + es.wolvesDriven + '      Notes found:  ' + es.notesRead + ' / 4',
    'Trades with Mara:  ' + es.tradesMade,
    'Mara’s errand:  ' + (es.questDone ? 'done — Ember Charm' : 'not done') + '      Spear:  ' + (es.spear ? 'crafted' : 'never made'),
  ];
  for (var ri = 0; ri < rows.length; ri++) ctx.fillText(rows[ri], VIEW_W / 2, 300 + ri * 28);
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(game.time * 4);
  ctx.fillStyle = '#ffd682'; ctx.font = 'bold 15px sans-serif';
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', VIEW_W / 2, 520);
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
}

function drawTradePanel(ctx, game) {
  ctx.fillStyle = 'rgba(8,12,20,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(12,18,26,0.94)';
  rr(ctx, 330, 130, 620, 420, 12); ctx.fill();
  ctx.strokeStyle = '#ffd682'; ctx.lineWidth = 1.5;
  rr(ctx, 330, 130, 620, 420, 12); ctx.stroke();
  ctx.fillStyle = '#ffd682'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('OLD MARA — TRADER', VIEW_W / 2, 168);
  ctx.textAlign = 'left';
  if (hasImage(game.images.mara)) ctx.drawImage(game.images.mara, 356, 186, 110, 110);
  else {
    ctx.fillStyle = '#6a4a8f';
    ctx.beginPath(); ctx.arc(411, 240, 40, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'italic 14px Georgia, serif';
  var mq = wrapText(ctx, '"Fire keeps the wolves honest, traveller. Trade fair, and mind the sixth dawn."', 380);
  for (var i = 0; i < mq.length; i++) ctx.fillText(mq[i], 486, 210 + i * 20);
  // v2: Mara's errand — one row under her quote.
  var qs = questState(game);
  var qy = 272;
  ctx.fillStyle = qs === 'done' ? 'rgba(90,140,90,0.55)' : qs === 'ready' ? 'rgba(46,110,46,0.9)' : 'rgba(70,70,70,0.9)';
  rr(ctx, 356, qy, 568, 36, 6); ctx.fill();
  ctx.strokeStyle = qs === 'ready' ? '#ffd682' : 'rgba(255,255,255,0.25)';
  rr(ctx, 356, qy, 568, 36, 6); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
  var qtext = qs === 'done' ? '[4] ✓ Errand done — Ember Charm earned (night cold bites half as hard)' :
    qs === 'ready' ? '[4] Errand ready! Give 5 berries + 2 stone → Ember Charm' :
    'Errand: bring Mara 5 berries + 2 stone (you have ' + game.inv.berries + 'B · ' + game.inv.stone + 'S)';
  ctx.fillText(qtext, 370, qy + 22);
  game.ui.questRect = { x: 356, y: qy, w: 568, h: 36 };
  game.ui.tradeRects = [];
  for (var ti = 0; ti < TRADES.length; ti++) {
    var t = TRADES[ti];
    var ty = 316 + ti * 56;
    var ok = canTrade(game, t.id);
    ctx.fillStyle = ok ? 'rgba(46,110,46,0.9)' : 'rgba(70,70,70,0.9)';
    rr(ctx, 356, ty, 568, 46, 6); ctx.fill();
    ctx.strokeStyle = ok ? '#ffd682' : 'rgba(255,255,255,0.25)';
    rr(ctx, 356, ty, 568, 46, 6); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(t.name + '  —  ' + costText(t.cost) + '  →  ' + (t.give.bandage ? 'Bandage' : t.give.meal ? 'Meal' : 'Stew'), 370, ty + 19);
    ctx.fillStyle = '#ffe9b8'; ctx.font = '12px sans-serif';
    ctx.fillText(t.desc, 370, ty + 36);
    game.ui.tradeRects.push({ x: 356, y: ty, w: 568, h: 46, id: t.id });
  }
  ctx.fillStyle = '#ffd682'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Your stock:  WOOD ' + game.inv.wood + '  ·  STONE ' + game.inv.stone + '  ·  BERRIES ' + game.inv.berries + '  ·  FIBRE ' + game.inv.fiber, VIEW_W / 2, 500);
  ctx.fillStyle = 'rgba(255,233,184,0.7)'; ctx.font = '12px sans-serif';
  ctx.fillText('E / ESC — close', VIEW_W / 2, 528);
  ctx.textAlign = 'left';
}

function drawNotePanel(ctx, game) {
  ctx.fillStyle = 'rgba(8,12,20,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  var n = game.noteOpen;
  ctx.fillStyle = '#f3e6c8';
  rr(ctx, 340, 160, 600, 320, 8); ctx.fill();
  ctx.strokeStyle = '#8d7d5a'; ctx.lineWidth = 2;
  rr(ctx, 340, 160, 600, 320, 8); ctx.stroke();
  ctx.fillStyle = '#3e2723'; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(n ? n.title : '', VIEW_W / 2, 202);
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(VIEW_W / 2 - 60, 214, 120, 2);
  ctx.font = '15px Georgia, serif'; ctx.textAlign = 'left';
  var lines = wrapText(ctx, n ? n.text : '', 540);
  for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], 370, 248 + i * 22);
  ctx.fillStyle = '#8d7d5a'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('E / ESC — put it away', VIEW_W / 2, 458);
  ctx.textAlign = 'left';
}
