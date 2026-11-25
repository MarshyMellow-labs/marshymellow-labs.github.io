import {height, maxShipHp, pickupInfo, width} from './simulation.js';

const stars = Array.from({length: 124}, (_, index) => ({
  x: ((index * 131.973) % width),
  y: ((index * 83.741) % height),
  size: index % 7 === 0 ? 1.8 : 0.9,
  speed: 0.38 + index % 5 * .23,
}));
const craft = {
  scout: {colour:'#ffc991', hull:[[0,14],[-13,-4],[-8,-11],[8,-11],[13,-4]]},
  skimmer: {colour:'#fca6c7', hull:[[0,10],[-20,2],[-13,-8],[-6,-5],[0,-12],[6,-5],[13,-8],[20,2]]},
  interceptor: {colour:'#ff8f72', hull:[[0,21],[-16,-10],[-7,-7],[0,-16],[7,-7],[16,-10]]},
  lancer: {colour:'#ffdb7c', hull:[[0,22],[-12,4],[-11,-15],[0,-9],[11,-15],[12,4]]},
  minelayer: {colour:'#d8e58d', hull:[[0,14],[-17,10],[-18,-6],[-10,-14],[10,-14],[18,-6],[17,10]]},
  weaver: {colour:'#bbadff', hull:[[0,17],[-15,13],[-21,-6],[-12,-11],[0,-5],[12,-11],[21,-6],[15,13]]},
  rail: {colour:'#ffad84', hull:[[0,25],[-7,10],[-21,6],[-16,-19],[-8,-14],[0,-23],[8,-14],[16,-19],[21,6],[7,10]]},
  fortress: {colour:'#f29bb5', hull:[[0,20],[-23,11],[-27,-7],[-15,-19],[15,-19],[27,-7],[23,11]]},
  carrier: {colour:'#af90fc', hull:[[0,26],[-11,15],[-31,18],[-34,-7],[-19,-23],[19,-23],[34,-7],[31,18],[11,15]]},
  boss: {colour:'#f3a1f5', hull:[[0,38],[-15,22],[-34,25],[-59,-7],[-40,-22],[-31,-10],[-17,-31],[17,-31],[31,-10],[40,-22],[59,-7],[34,25],[15,22]]},
};
const flagships = [
  craft.boss,
  {colour:'#a7a6ff',hull:[[0,38],[-18,20],[-52,11],[-57,-8],[-30,-8],[-26,-20],[0,-34],[26,-20],[30,-8],[57,-8],[52,11],[18,20]]},
  {colour:'#fba6b6',hull:[[0,31],[-17,30],[-35,18],[-52,-4],[-45,-27],[-19,-18],[0,-29],[19,-18],[45,-27],[52,-4],[35,18],[17,30]]},
  {colour:'#d9e293',hull:[[0,34],[-18,16],[-31,25],[-49,12],[-50,-16],[-31,-26],[-20,-12],[0,-32],[20,-12],[31,-26],[50,-16],[49,12],[31,25],[18,16]]},
  {colour:'#ffc083',hull:[[0,42],[-14,17],[-25,15],[-42,27],[-53,5],[-45,-19],[-35,-15],[-25,-23],[0,-39],[25,-23],[35,-15],[45,-19],[53,5],[42,27],[25,15],[14,17]]},
  {colour:'#a6e5e8',hull:[[0,43],[-15,18],[-40,15],[-52,-8],[-54,-30],[-30,-13],[-19,-24],[0,-17],[19,-24],[30,-13],[54,-30],[52,-8],[40,15],[15,18]]},
];

const playerHull = [[0,-20],[17,13],[8,9],[0,13],[-8,9],[-17,13]];
const humanHull = [[0,-14],[13,9],[3,6],[0,10],[-3,6],[-13,9]];
const alienHull = [[0,-14],[15,3],[7,11],[0,5],[-7,11],[-15,3]];
const interceptorHull = [[0,-16],[5,-4],[14,-5],[11,6],[5,10],[0,6],[-5,10],[-11,6],[-14,-5],[-5,-4]];

const pickupFrame = [[0,-13],[11,-7],[11,7],[0,13],[-11,7],[-11,-7]];
const pickupArt = {
  damage: [[[-1,-9],[-7,2],[-1,2],[-3,9],[7,-3],[1,-3],[4,-9]]],
  health: [[[-3,-8],[3,-8],[3,-3],[8,-3],[8,3],[3,3],[3,8],[-3,8],[-3,3],[-8,3],[-8,-3],[-3,-3]]],
  pulse: [[[0,-9],[3,-3],[3,5],[-3,5],[-3,-3]],[[-2,7],[2,7],[2,9],[-2,9]]],
  spread: [[[-9,-5],[-6,-7],[-1,5],[-4,7]],[[0,-10],[2,-7],[2,7],[-2,7],[-2,-7]],[[6,-7],[9,-5],[4,7],[1,5]]],
  lance: [[[0,-10],[4,-3],[2,0],[2,9],[-2,9],[-2,0],[-4,-3]],[[-7,2],[-5,0],[-5,8],[-7,8]],[[7,2],[5,0],[5,8],[7,8]]],
  shield: [[[-7,-7],[0,-9],[7,-7],[7,0],[5,5],[0,9],[-5,5],[-7,0]]],
  freeze: [[[-1.3,-9],[1.3,-9],[1.3,9],[-1.3,9]],[[-8,-6],[9,4],[8,6],[-9,-4]],[[-9,4],[8,-6],[9,-4],[-8,6]]],
  nuke: [[[0,-10],[2,-4],[8,-7],[6,-2],[10,1],[5,3],[7,8],[2,6],[0,10],[-3,5],[-8,8],[-6,2],[-10,0],[-5,-3],[-7,-7],[-2,-4]]],
  human: [[[0,-9],[8,6],[2,4],[0,7],[-2,4],[-8,6]]],
  alien: [[[0,-7],[9,0],[6,6],[0,4],[-6,6],[-9,0]]],
  interceptor: [interceptorHull.map(([x,y]) => [x * .61,y * .61])],
};

function tracePolygon(ctx,path) {
  ctx.beginPath();
  path.forEach(([x,y],index) => index === 0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y));
  ctx.closePath();
}

function shape(ctx, path, fill, stroke) {
  tracePolygon(ctx,path);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.fill();
  ctx.stroke();
}

export function drawPickupBadge(ctx,type,x,y,scale = 1) {
  const {colour} = pickupInfo[type];
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.lineWidth = 1.8;
  shape(ctx,pickupFrame,'#101d30',colour);
  ctx.fillStyle = colour;
  for (const piece of pickupArt[type]) {
    tracePolygon(ctx,piece);
    ctx.fill();
  }
  if (type === 'alien' || type === 'human' || type === 'interceptor') {
    ctx.fillStyle = '#101d30';
    ctx.fillRect(-2,-1,4,3);
  }
  ctx.restore();
}

export function createRenderer(ctx) {
  const sky = ctx.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, '#100e28');
  sky.addColorStop(.45, '#111a35');
  sky.addColorStop(1, '#0a1427');

  function drawSpace(run) {
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,width,height);
    const earthY = 870 + run.distance * .52;
    if (earthY < 1035) {
      const earth = ctx.createRadialGradient(265, earthY - 120, 65, 285, earthY, 336);
      earth.addColorStop(0, '#132946');
      earth.addColorStop(.91, '#233f66');
      earth.addColorStop(1, '#7296bf');
      ctx.fillStyle = earth;
      ctx.beginPath();
      ctx.arc(290, earthY, 324, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of stars) {
      ctx.fillStyle = star.size > 1 ? '#afc9e48f' : '#9b9cda67';
      const y = (star.y + run.distance * star.speed) % height;
      ctx.fillRect(star.x,y,star.size,star.size * (star.speed > 1.1 ? 2.4 : 1));
    }
  }

  function warnAttack(enemy) {
    const warning = enemy.warning;
    if (!warning) return;
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffb77e';
    ctx.setLineDash([8,6]);
    const lanes = warning.lanes ?? (warning.lane != null ? [warning.lane] : null);
    if (lanes) {
      ctx.fillStyle = '#e6806028';
      ctx.beginPath();
      for (const lane of lanes) {
        ctx.fillRect(lane - 27,0,54,height);
        ctx.moveTo(lane - 27,0);
        ctx.lineTo(lane - 27,height);
        ctx.moveTo(lane + 27,0);
        ctx.lineTo(lane + 27,height);
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(enemy.x,enemy.y);
      ctx.lineTo(enemy.x + Math.cos(warning.angle) * 700, enemy.y + Math.sin(warning.angle) * 700);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawMine(mine) {
    const danger = mine.age >= 2.65;
    ctx.save();
    ctx.translate(mine.x,mine.y);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = danger ? '#ffca82' : '#d8e58d';
    ctx.beginPath();
    ctx.arc(0,0,danger ? 11 : 8,0,Math.PI * 2);
    ctx.stroke();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#d8e58d';
    ctx.fillRect(-2.6,-2.6,5.2,5.2);
    ctx.restore();
  }

  function enemyShip(enemy) {
    const style = enemy.kind === 'boss' ? flagships[enemy.variant] ?? craft.boss : craft[enemy.kind];
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    if (enemy.elite) {
      ctx.strokeStyle = '#ffe3a2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0,0,enemy.radius + 5,0,Math.PI * 2);
      ctx.stroke();
    }
    const heading = enemy.warning?.angle ?? enemy.heading;
    if (enemy.kind === 'interceptor' && heading != null) ctx.rotate(heading - Math.PI / 2);
    if (enemy.kind === 'boss') ctx.rotate(enemy.variant === 1 ? .09 : Math.sin(enemy.age * 2) * .07);
    ctx.lineWidth = enemy.kind === 'boss' ? 2.9 : 1.5;
    shape(ctx,style.hull,'#432942',style.colour);
    ctx.fillStyle = style.colour;
    ctx.beginPath();
    ctx.ellipse(0, -2, enemy.kind === 'boss' ? 9 : 3.5, enemy.kind === 'boss' ? 11 : 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (enemy.kind === 'boss') {
      const light = .68 + Math.cos(enemy.age * 7) * .20;
      ctx.globalAlpha = light;
      ctx.fillRect(-32,2,12,3);
      ctx.fillRect(20,2,12,3);
    }
    ctx.restore();
  }

  function alliedShip(ship, run, player = false) {
    const alien = ship.kind === 'alien';
    const interceptor = ship.kind === 'interceptor';
    const colour = player ? '#c2ffdf' : interceptor ? pickupInfo.interceptor.colour : alien ? '#cea0ff' : '#87dfff';
    const glow = run.shields > 0;
    ctx.save();
    ctx.translate(ship.x,ship.y);
    ctx.globalAlpha = player ? 1 : .6;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 17) % 2 === 0) ctx.globalAlpha *= .54;
    ctx.lineWidth = player ? 2.2 : 1.5;
    if (glow) {
      ctx.strokeStyle = '#89e9ff';
      ctx.fillStyle = '#459cef30';
      ctx.beginPath();
      ctx.arc(0,0,player ? 25 : 17,0,Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const hull = player ? playerHull : interceptor ? interceptorHull : alien ? alienHull : humanHull;
    const paint = player ? '#2b8e80' : interceptor ? '#851f3a' : alien ? '#42365a' : '#254b6f';
    shape(ctx,hull,paint,colour);
    if (player) {
      ctx.beginPath();
      ctx.arc(0,0,ship.radius,0,Math.PI * 2);
      ctx.fillStyle = '#182735';
      ctx.fill();
      ctx.strokeStyle = '#f4fff9';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else {
      ctx.fillStyle = ship.weapon === 'pulse' ? colour : pickupInfo[ship.weapon].colour;
      ctx.fillRect(-2,-2,4,4);
    }
    ctx.fillStyle = colour;
    ctx.fillRect(-2,player ? 15 : 10,4,5 + Math.sin(run.elapsed * 41 + ship.x) * 2);
    if (!player && ship.hp < maxShipHp) {
      for (let point = 0; point < maxShipHp; point += 1) {
        ctx.fillStyle = point < ship.hp ? colour : '#3a3448';
        ctx.fillRect(-9 + point * 6,-20,5,2.5);
      }
    }
    ctx.restore();
  }

  function drawWreck(wreck,reducedMotion) {
    ctx.save();
    ctx.translate(wreck.x,wreck.y);
    if (!reducedMotion) ctx.rotate(wreck.angle);
    ctx.lineWidth = wreck.kind === 'player' ? 2.7 : 2;
    const hull = wreck.kind === 'player' ? playerHull : wreck.kind === 'interceptor' ? interceptorHull : wreck.kind === 'alien' ? alienHull : humanHull;
    shape(ctx,hull,'#8b422c','#ffd19c');
    ctx.fillStyle = '#fff0c7';
    ctx.fillRect(-2,-2,4,5);
    ctx.fillStyle = '#ff9e68';
    ctx.fillRect(-2,11,4,12);
    ctx.restore();
  }

  function drawBurst(effect,reducedMotion) {
    if (reducedMotion && !effect.blast) return;
    const remaining = effect.time / effect.duration;
    const radius = reducedMotion ? effect.radius : 5 + (1 - remaining) * effect.radius;
    ctx.save();
    if (effect.blast) {
      ctx.globalAlpha = remaining * .14;
      ctx.fillStyle = effect.color;
      ctx.beginPath();
      ctx.arc(effect.x,effect.y,effect.radius,0,Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = remaining * .86;
      ctx.fillStyle = '#ffedd1';
      ctx.beginPath();
      ctx.arc(effect.x,effect.y,4 + remaining * 19,0,Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = remaining * .75;
    }
    ctx.strokeStyle = effect.color;
    ctx.lineWidth = effect.blast ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(effect.x,effect.y,radius,0,Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawInterceptPulse(pulse) {
    ctx.save();
    ctx.globalAlpha = pulse.time / pulse.duration;
    ctx.strokeStyle = pickupInfo.interceptor.colour;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pulse.x,pulse.y);
    ctx.lineTo(pulse.targetX,pulse.targetY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pulse.targetX,pulse.targetY,6,0,Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawPickupScore(popup,reducedMotion) {
    const remaining = popup.time / popup.duration;
    const x = Math.max(35,Math.min(popup.x,width - 35));
    const rise = reducedMotion ? 16 : 16 + (1 - remaining) * 22;
    const y = Math.max(24,popup.y - rise);
    const label = '+' + popup.value;
    ctx.save();
    ctx.font = '750 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1,remaining * 3);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#101522';
    ctx.fillStyle = '#ffe8a9';
    ctx.strokeText(label,x,y);
    ctx.fillText(label,x,y);
    ctx.restore();
  }

  function drawPickupHint(item,displayScale,badgeScale) {
    if (!item.firstDrop || item.y < 0 || item.y > height) return;
    const {colour,label,hint = label} = pickupInfo[item.type];
    const size = Math.max(14, 11.5 * displayScale);
    const padding = size * .55;
    const boxHeight = size * 1.65;
    const gap = item.radius * badgeScale + 7;

    ctx.save();
    ctx.font = '650 ' + size + 'px system-ui, sans-serif';
    const boxWidth = Math.min(width - 16,ctx.measureText(hint).width + padding * 2);
    const left = Math.max(8,Math.min(item.x - boxWidth / 2, width - boxWidth - 8));
    const top = item.y + gap + boxHeight < height - 8
      ? item.y + gap
      : item.y - gap - boxHeight;
    ctx.fillStyle = '#121625';
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(left,top,boxWidth,boxHeight,6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#faf4ef';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint,left + padding,top + boxHeight / 2,boxWidth - padding * 2);
    ctx.restore();
  }

  return function draw(run, reducedMotion = false) {
    drawSpace(run);
    for (const enemy of run.enemies) warnAttack(enemy);
    for (const enemy of run.enemies) enemyShip(enemy);
    for (const mine of run.mines) drawMine(mine);
    if (run.pickups.length) {
      const displayScale = width / (ctx.canvas.clientWidth || width);
      const badgeScale = Math.max(1,Math.min(1.35,displayScale * .57));
      for (const item of run.pickups) drawPickupHint(item,displayScale,badgeScale);
      for (const item of run.pickups) drawPickupBadge(ctx,item.type,item.x,item.y,badgeScale);
    }
    for (const shot of run.shots) {
      ctx.fillStyle = shot.weapon === 'pulse'
        ? (shot.ally === 'alien' ? '#ceaeed' : '#aaffde')
        : pickupInfo[shot.weapon].colour;
      const tall = shot.weapon === 'lance' ? 23 : 13;
      const wide = shot.weapon === 'lance' ? 4 : 3;
      if (shot.vx !== 0) {
        ctx.save();
        ctx.translate(shot.x,shot.y);
        ctx.rotate(Math.atan2(shot.vx,-shot.vy));
        ctx.fillRect(-wide / 2,-tall / 2,wide,tall);
        ctx.restore();
      } else {
        ctx.fillRect(shot.x - wide / 2,shot.y - tall / 2,wide,tall);
      }
    }
    for (const pulse of run.interceptPulses) drawInterceptPulse(pulse);
    for (const ally of run.allies) alliedShip(ally,run);
    const frost = run.freeze > 0 ? pickupInfo.freeze.colour : null;
    for (const bullet of run.bullets) {
      ctx.fillStyle = frost ?? (bullet.style === 'boss' ? '#ffd4fb' : bullet.style === 'minelayer' ? '#e9f6af' : '#ff94af');
      ctx.strokeStyle = frost ? '#315576' : bullet.style === 'boss' ? '#e565cc' : '#542441';
      if (bullet.style === 'rail') {
        ctx.fillStyle = frost ?? '#ffe3af';
        ctx.fillRect(bullet.x - 5,bullet.y - 10,10,22);
        continue;
      }
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(bullet.x,bullet.y,bullet.radius,0,Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (run.player.hp > 0) alliedShip(run.player,run,true);
    for (const wreck of run.wrecks) drawWreck(wreck,reducedMotion);
    for (const effect of run.bursts) drawBurst(effect,reducedMotion);
    for (const popup of run.pickupScores) drawPickupScore(popup,reducedMotion);
  };
}
