import { addEnemies, flyEnemies, flyMines, height, shipTypes, width } from './enemies.js';

export { height, width };
const slots = [
  [-39,12], [39,12], [-73,30], [73,30], [-109,46], [109,46],
  [-49,59], [49,59], [0,66], [-149,59], [149,59],
  [-91,83], [91,83], [-29,97], [29,97],
];
export const maxAllies = slots.length;
export const maxShipHp = 3;
const shieldDuration = 4;
const freezeDuration = 4;
const overflowScore = 100;
const scorePopupDuration = 1.2;
const interceptRange = 220;
const interceptPulseDuration = .16;
const wingmanBlastRadius = 132;
const humanProjectileSpeedScale = 1.5;
const hitInvulnerability = 2;
const hitClearRadius = 120;
const projectileSlowdown = .15;
const projectileSlowdownTime = 1.2;
const nukeRadius = 310;
const maxDamageBoost = 5;
export const weaponNames = {pulse: 'Pulse', spread: 'Spread', lance: 'Lance'};
export const pickupInfo = {
  damage: {colour: '#b1ffbf', label: 'Damage boosted', hint: 'Boosts fleet damage'},
  health: {colour: '#ff9db7', hint: 'Repairs 1 HP on every ship'},
  spread: {colour: '#e5b8ff', label: 'Spread equipped', hint: 'Fires 3 shots in a fan'},
  lance: {colour: '#c1aaff', label: 'Lance equipped', hint: 'Pierces up to 3 enemies'},
  pulse: {colour: '#cffae7', label: 'Pulse equipped', hint: 'Fires a rapid stream of shots'},
  shield: {colour: '#8fe6ff', hint: 'Shields the whole fleet for ' + shieldDuration + 's'},
  freeze: {colour: '#b3eaff', hint: 'Freezes enemy ships and bullets for ' + freezeDuration + 's'},
  nuke: {colour: '#ffd27f', hint: 'Wide blast clears shots and damages enemies'},
  human: {colour: '#87dfff', label: 'Human ship'},
  alien: {colour: '#e1b2ff', label: 'Friendly Alien Ship'},
  interceptor: {colour: '#ff777f', label: 'Interceptor'},
};
const supplyTimeline = [
  [0,'damage'], [9,'health'], [15,'spread'], [21,'human'], [25,'freeze'], [28,'shield'],
  [36,'lance'], [40,'interceptor'], [45,'alien'], [55,'nuke'], [66,'pulse'],
];
const wingmanTypes = ['human','alien','interceptor'];

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const overlaps = (a, b, extra = 0) => {
  const radius = a.radius + (b.radius ?? 0) + extra;
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= radius ** 2;
};

function formationAnchor(player, count) {
  let left = 0;
  let right = 0;
  let back = 0;
  for (let index = 0; index < count; index += 1) {
    const [x,y] = slots[index];
    left = Math.min(left,x);
    right = Math.max(right,x);
    back = Math.max(back,y);
  }
  return {
    x:clamp(player.x,19 - left,width - 19 - right),
    y:Math.min(player.y,height - 19 - back),
  };
}

function addAlly(run, kind) {
  if (run.allies.length >= maxAllies) return;
  const {x,y} = formationAnchor(run.player,run.allies.length + 1);
  const [dx,dy] = slots[run.allies.length];
  run.allies.push({
    kind, x:x + dx, y:y + dy,
    hp: maxShipHp, weapon: 'pulse', radius: 10, cooldown: 0.26 + run.allies.length * 0.065, invulnerable: 0,
  });
}

export function newRun(secrets = {}, random = Math.random) {
  const startingWingmen = 2 + (secrets.wingman ?? 0);
  const run = {
    player: {x: width / 2, y: height * 0.8, radius: 5, hp: maxShipHp, cooldown: 0, invulnerable: 0},
    pickupReach: 113 + (secrets.range ?? 0) * 22.5, allies: [], enemies: [], bullets: [], mines: [], shots: [], pickups: [], bursts: [], wrecks: [],
    pickupScores: [], interceptPulses: [],
    distance: 0, score: 0, elapsed: 0, bosses: 0, nextBoss: 30, enemyIntroduction: 0,
    seenDrops: new Set(),
    spawnTimer: 0.2, nextSupply: 1.6, nextRescue: 33, rescues: 0, supplyIntroduction: 0, shields: 0, freeze: 0,
    damage: 1, weapon: 'pulse', notice: null, endingIn: null, end: false, random,
  };
  for (let i = 0; i < startingWingmen; i += 1) addAlly(run, 'human');
  return run;
}

function notify(run, text, color) {
  run.notice = {text, color, time: 2.4};
}

function burst(run, x, y, color, radius = 32, blast = false) {
  if (run.bursts.length >= 45) {
    const index = run.bursts.findIndex(effect => !effect.blast);
    if (index === -1 && !blast) return;
    run.bursts.splice(Math.max(0,index),1);
  }
  const duration = blast ? .52 : .38;
  run.bursts.push({x,y,color,radius,time:duration,duration,blast});
}

function wreckShip(run, ship, vx, vy) {
  const kind = ship === run.player ? 'player' : ship.kind;
  const magnitude = Math.hypot(vx,vy) || 1;
  const direction = vx < 0 ? -1 : 1;
  const alien = kind === 'alien';
  const interceptor = kind === 'interceptor';
  if (interceptor) run.freeze = freezeDuration;
  run.wrecks.push({
    kind, x:ship.x, y:ship.y,
    vx:alien || interceptor ? 0 : direction * 52 + vx / magnitude * 82,
    vy:alien ? -320 : interceptor ? 0 : 48 + vy / magnitude * 64,
    radius:kind === 'player' ? 147 : wingmanBlastRadius * (alien ? 2 : 1),
    time:kind === 'player' ? .9 : .78,
    angle:0, spin:alien || interceptor ? 0 : direction * 9.5, trail:0,
  });
}

function clearBlastHazards(run, blast) {
  run.bullets = run.bullets.filter(bullet => !overlaps(blast,bullet));
  run.mines = run.mines.filter(mine => !overlaps(blast,mine));
}

function detonateWreck(run, wreck) {
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0 || !overlaps(wreck,enemy)) continue;
    const proximity = 1 - Math.min(1, Math.hypot(enemy.x - wreck.x,enemy.y - wreck.y) / wreck.radius);
    const damage = 17 + proximity * 29;
    enemy.hp -= enemy.kind === 'boss' ? Math.min(damage, enemy.maxHp * .19) : damage;
  }
  clearBlastHazards(run,wreck);
  burst(run,wreck.x,wreck.y,wreck.kind === 'alien' ? pickupInfo.alien.colour : '#ffd08d',wreck.radius,true);
  if (wreck.kind === 'player') run.endingIn = .43;
  else notify(run,'Wingman wreck detonated','#ffd08d');
}

function advanceWrecks(run, dt) {
  run.wrecks = run.wrecks.filter(wreck => {
    wreck.time -= dt;
    wreck.x = clamp(wreck.x + wreck.vx * dt,16,width - 16);
    wreck.y = clamp(wreck.y + wreck.vy * dt,24,height - 18);
    wreck.angle += wreck.spin * dt;
    wreck.trail -= dt;
    if (wreck.trail <= 0) {
      burst(run,wreck.x,wreck.y,'#ff936a',17);
      wreck.trail = .09;
    }
    if (wreck.time > 0) return true;
    detonateWreck(run,wreck);
    return false;
  });
}

function nuke(run) {
  const {x,y} = run.player;
  const blast = {x,y,radius:nukeRadius};
  clearBlastHazards(run,blast);
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0 || !overlaps(blast,enemy)) continue;
    enemy.hp -= Math.min(48,enemy.maxHp * (enemy.kind === 'boss' ? .14 : .55));
  }
  const {colour} = pickupInfo.nuke;
  burst(run,x,y,colour,nukeRadius,true);
  notify(run,'Nuke detonated',colour);
}

function drop(run, type, x, y, lingering = false) {
  if (run.pickups.length >= 30) return false;
  const firstDrop = !run.seenDrops.has(type);
  run.seenDrops.add(type);
  run.pickups.push({type, x: clamp(x, 20, width - 20), y, speed: lingering ? 42 : 57, radius: 13, firstDrop});
  return true;
}

function canDrop(run, type) {
  const index = supplyTimeline.findIndex(([, item]) => item === type);
  return index >= 0 && index < run.supplyIntroduction;
}

function randomSupply(run) {
  const unlocked = Math.max(1,run.supplyIntroduction);
  return supplyTimeline[Math.floor(run.random() * unlocked)][1];
}

function advanceSupplies(run) {
  const introduction = supplyTimeline[run.supplyIntroduction];
  if (introduction && run.elapsed >= Math.max(1.6,introduction[0])) {
    const type = introduction[1];
    if (!drop(run,type,clamp(run.player.x + (run.random() - .5) * 112,36,width - 36),run.supplyIntroduction < 2 ? 132 : 18,wingmanTypes.includes(type))) return;
    run.supplyIntroduction += 1;
    run.nextSupply = run.elapsed + 6;
  } else if (run.elapsed >= run.nextSupply) {
    drop(run,randomSupply(run),clamp(run.player.x + (run.random() - .5) * 146,36,width - 36),18);
    run.nextSupply = run.elapsed + 9;
  }
  if (run.elapsed >= run.nextRescue && canDrop(run,'human')) {
    const unlocked = wingmanTypes.filter(type => canDrop(run,type));
    const type = unlocked[run.rescues++ % unlocked.length];
    drop(run,type,clamp(run.player.x + 42,35,width - 35),8,true);
    run.nextRescue = run.elapsed + 21;
  }
}

function canCollect(run, type) {
  return run.allies.length > 0 || !Object.hasOwn(weaponNames,type);
}

function scoreOverflowPickup(run, item) {
  run.score += overflowScore;
  run.pickupScores.push({x:item.x,y:item.y,value:overflowScore,time:scorePopupDuration,duration:scorePopupDuration});
}

function collect(run, item) {
  const {type} = item;
  const pickup = pickupInfo[type];
  if (type === 'nuke') {
    nuke(run);
    return;
  }
  if (type === 'shield') {
    if (run.shields === 0) run.shields = shieldDuration;
    return;
  }
  if (type === 'freeze') {
    run.freeze = freezeDuration;
    return;
  }
  if (type === 'damage') run.damage = Math.min(maxDamageBoost, run.damage + .32);
  if (type === 'health') {
    const ships = [run.player, ...run.allies];
    if (ships.every(ship => ship.hp >= maxShipHp)) {
      scoreOverflowPickup(run,item);
      return;
    }
    for (const ship of ships) ship.hp = Math.min(maxShipHp,ship.hp + 1);
    notify(run,'Fleet repaired · +1 HP',pickup.colour);
    return;
  }
  if (Object.hasOwn(weaponNames, type)) {
    const previous = run.weapon;
    const recipients = run.allies.filter(ally => ally.weapon !== previous);
    const fighters = recipients.filter(ally => ally.kind !== 'interceptor');
    const candidates = fighters.length ? fighters : recipients;
    const wingman = candidates.find(ally => ally.weapon === 'pulse')
      ?? candidates.find(ally => ally.weapon === type)
      ?? candidates[0];
    run.weapon = type;
    if (wingman) {
      wingman.weapon = previous;
      notify(run,pickup.label + ' · Wingman took ' + weaponNames[previous],pickup.colour);
    } else {
      notify(run,pickup.label + ' · Wingmen already have ' + weaponNames[previous],pickup.colour);
    }
    return;
  }
  if (wingmanTypes.includes(type)) {
    if (run.allies.length >= maxAllies) {
      scoreOverflowPickup(run,item);
      return;
    }
    addAlly(run,type);
  }
  notify(run, pickup.label, pickup.colour);
}

function interceptBullet(run, origin) {
  let nearestIndex = -1;
  let nearestDistanceSquared = interceptRange ** 2;
  for (const [index, bullet] of run.bullets.entries()) {
    if (bullet.x < 0 || bullet.x > width || bullet.y < 0 || bullet.y > height) continue;
    const distanceSquared = (bullet.x - origin.x) ** 2 + (bullet.y - origin.y) ** 2;
    if (distanceSquared < nearestDistanceSquared) {
      nearestIndex = index;
      nearestDistanceSquared = distanceSquared;
    }
  }
  if (nearestIndex === -1) return false;
  const [bullet] = run.bullets.splice(nearestIndex,1);
  run.interceptPulses.push({
    x:origin.x,y:origin.y,targetX:bullet.x,targetY:bullet.y,time:interceptPulseDuration,duration:interceptPulseDuration,
  });
  origin.cooldown = .46;
  return true;
}

function fire(run, origin, dt) {
  if (origin.cooldown > 0) return;
  if (origin.kind === 'interceptor' && interceptBullet(run,origin)) return;
  if (run.shots.length > 140) return;
  const ally = origin !== run.player;
  let nearest;
  let targetDistanceSquared = Infinity;
  for (const target of run.enemies) {
    const {x, y, radius} = target;
    if (target.hp <= 0 || x + radius < 0 || x - radius > width || y + radius < 0 || y - radius > height) continue;
    const distanceSquared = (x - origin.x) ** 2 + (y - origin.y) ** 2;
    if (distanceSquared < targetDistanceSquared) {
      nearest = target;
      targetDistanceSquared = distanceSquared;
    }
  }
  if (ally && !nearest) return;
  const aim = nearest ? Math.atan2(nearest.x - origin.x, origin.y - nearest.y) : 0;

  const weapon = ally ? origin.weapon : run.weapon;
  const weaponPower = weapon === 'spread' ? .7 : weapon === 'lance' ? 1.85 : 1;
  origin.cooldown = ally ? (origin.kind === 'human' ? .68 : .88) : (weapon === 'lance' ? .24 : .135);
  const directions = weapon === 'spread' ? [-.21, 0, .21] : [0];
  const projectileSpeed = weapon === 'lance' ? 698 : 542;
  const speed = projectileSpeed * (origin.kind === 'human' ? humanProjectileSpeedScale : 1);
  const muzzleDistance = Math.min(15 + speed * dt * .3, Math.sqrt(targetDistanceSquared) / 2);
  const x = origin.x + Math.sin(aim) * muzzleDistance;
  const y = origin.y - Math.cos(aim) * muzzleDistance;
  for (const angle of directions) {
    run.shots.push({
      x, y, vx: Math.sin(angle + aim) * speed, vy: -Math.cos(angle + aim) * speed,
      radius: weapon === 'lance' ? 5 : 3, weapon, ally: origin.kind,
      damage: run.damage * weaponPower * (ally ? .43 : 1),
      hits: weapon === 'lance' ? new Set() : null,
    });
  }
}

function flyFleet(run, dt, input) {
  const {player} = run;
  const x = Number(input.right) - Number(input.left);
  const y = Number(input.down) - Number(input.up);
  const magnitude = Math.hypot(x,y) || 1;
  if (input.pointer) {
    const dx = input.pointer.x - player.x;
    const dy = input.pointer.y - player.y;
    const approach = Math.min(1, 530 * dt / (Math.hypot(dx,dy) || 1));
    player.x += dx * approach;
    player.y += dy * approach;
  } else {
    const speed = input.focus ? 175 : 340;
    player.x += x * speed * dt / magnitude;
    player.y += y * speed * dt / magnitude;
  }
  player.x = clamp(player.x, 18, width - 18);
  player.y = clamp(player.y, 65, height - 26);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.cooldown -= dt;
  if (input.fire) fire(run,player,dt);

  const claimed = new Set();
  const availablePickups = run.pickups.filter(item => canCollect(run,item.type));
  const anchor = formationAnchor(player,run.allies.length);
  run.allies.forEach((ally, index) => {
    const [dx, dy] = slots[index];
    let targetX = anchor.x + dx;
    let targetY = anchor.y + dy;
    let distance = run.pickupReach;
    let pickup = null;
    for (const item of availablePickups) {
      if (claimed.has(item)) continue;
      const d = Math.hypot(item.x - targetX, item.y - targetY);
      if (d < distance) {distance = d; pickup = item;}
    }
    if (pickup) {
      targetX = pickup.x;
      targetY = pickup.y;
      claimed.add(pickup);
    }
    const factor = Math.min(1, dt * (pickup ? 8 : 5.8));
    ally.x += (targetX - ally.x) * factor;
    ally.y += (targetY - ally.y) * factor;
    ally.invulnerable = Math.max(0, ally.invulnerable - dt);
    ally.cooldown -= dt;
    fire(run,ally,dt);
  });
}

function hitEnemies(run, dt) {
  run.shots = run.shots.filter(shot => {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (shot.y < -14 || shot.y > height + 14 || shot.x < -14 || shot.x > width + 14) return false;
    for (const enemy of run.enemies) {
      if (enemy.hp <= 0 || !overlaps(shot, enemy) || shot.hits?.has(enemy)) continue;
      enemy.hp -= shot.damage;
      if (!shot.hits) return false;
      shot.hits.add(enemy);
      if (shot.hits.size >= 3) return false;
    }
    return true;
  });
}

function reapEnemies(run) {
  run.enemies = run.enemies.filter(enemy => {
    if (enemy.hp > 0) return enemy.y < height + enemy.radius && enemy.x > -80 && enemy.x < width + 80;
    const boss = enemy.kind === 'boss';
    run.score += shipTypes[enemy.kind].score;
    burst(run, enemy.x, enemy.y, boss ? '#edb4ff' : '#ffbf88', boss ? 78 : 34);
    if (boss) {
      run.bosses += 1;
      run.nextBoss = Math.max(run.nextBoss, run.elapsed + 17);
      notify(run, enemy.name + ' defeated', '#edb4ff');
      if (canDrop(run,'health')) drop(run,'health',enemy.x - 44,enemy.y);
      if (canDrop(run,'human')) drop(run,canDrop(run,'alien') ? 'alien' : 'human',enemy.x + 44,enemy.y);
      drop(run,'damage',enemy.x,enemy.y + 25);
    } else if (run.random() < .22) {
      drop(run,randomSupply(run),enemy.x,enemy.y);
    }
    return false;
  });
}

function hitFleet(run, dt) {
  const {player} = run;
  const bulletClearZones = [];
  const canTakeHit = ship => ship.hp > 0 && ship.invulnerable <= 0;
  const impact = (ship,vx,vy) => {
    ship.invulnerable = hitInvulnerability;
    bulletClearZones.push({x:ship.x, y:ship.y, radius:hitClearRadius});
    burst(run,ship.x,ship.y,'#ffc7a7',hitClearRadius,true);
    const wingman = ship === player ? run.allies.findLast(ally => ally.hp > 0) : undefined;
    if (wingman) {
      wingman.hp = 0;
      wreckShip(run,wingman,vx,vy);
      notify(run,'Wingman took the hit','#ffc49d');
      return;
    }
    ship.hp -= 1;
    if (ship.hp === 0) {
      wreckShip(run,ship,vx,vy);
      if (ship !== player) notify(run,'Wingman down · watch the wreck','#ffc49d');
    } else if (ship === player) {
      notify(run,'Hull hit · ' + ship.hp + '/' + maxShipHp + ' HP','#ffc49d');
    }
  };
  run.bullets = run.bullets.filter(bullet => {
    const flightTime = bullet.flightTime ?? 0;
    const speedScale = 1 - projectileSlowdown * Math.min(1,flightTime / projectileSlowdownTime);
    bullet.x += bullet.vx * dt * speedScale;
    bullet.y += bullet.vy * dt * speedScale;
    bullet.flightTime = flightTime + dt;
    if (bullet.y < -35 || bullet.y > height + 25 || bullet.x < -25 || bullet.x > width + 25) return false;
    if (run.shields > 0 || !canTakeHit(player) || !overlaps(bullet,player)) return true;
    impact(player,bullet.vx,bullet.vy);
    return false;
  });
  if (run.shields === 0) {
    for (const enemy of run.enemies) {
      if (enemy.hp <= 0) continue;
      const ship = canTakeHit(player) && overlaps(enemy,player) ? player : run.allies.find(ally => canTakeHit(ally) && overlaps(enemy,ally));
      if (!ship) continue;
      impact(ship,ship.x - enemy.x,ship.y - enemy.y);
      if (enemy.kind !== 'boss') enemy.hp = 0;
    }
  }

  if (bulletClearZones.length) {
    run.bullets = run.bullets.filter(bullet => !bulletClearZones.some(zone => overlaps(zone,bullet)));
  }
  run.allies = run.allies.filter(ally => ally.hp > 0);
}

export function advance(run, input, dt) {
  if (run.end) return;
  if (run.notice) run.notice.time -= dt;
  run.bursts = run.bursts.filter(effect => (effect.time -= dt) > 0);
  run.pickupScores = run.pickupScores.filter(popup => (popup.time -= dt) > 0);
  run.interceptPulses = run.interceptPulses.filter(pulse => (pulse.time -= dt) > 0);
  advanceWrecks(run,dt);
  if (run.player.hp <= 0) {
    reapEnemies(run);
    if (run.endingIn !== null) run.end = (run.endingIn -= dt) <= 0;
    return;
  }
  run.elapsed += dt;
  run.distance += (43 + Math.min(run.elapsed * .15, 42)) * dt;
  run.shields = Math.max(0,run.shields - dt);
  const frozenStep = Math.min(run.freeze,dt);
  const combatStep = dt - frozenStep;
  run.freeze -= frozenStep;
  run.nextBoss += frozenStep;
  if (combatStep > 0) addEnemies(run,combatStep,run.random);
  advanceSupplies(run);
  flyFleet(run,dt,input);
  if (combatStep > 0) {
    flyEnemies(run,combatStep);
    flyMines(run,combatStep);
  }
  hitEnemies(run,dt);
  reapEnemies(run);
  run.pickups = run.pickups.filter(pickup => {
    pickup.y += pickup.speed * dt;
    if (overlaps(run.player, pickup, 7) || run.allies.some(ally => overlaps(ally, pickup, 6))) {
      if (canCollect(run,pickup.type)) {
        collect(run,pickup);
        return false;
      }
      if (!pickup.blocked) notify(run,'Need a wingman to swap weapons','#ffc49d');
      pickup.blocked = true;
    }
    return pickup.y < height + 18;
  });
  hitFleet(run,run.freeze > 0 ? 0 : combatStep);
  reapEnemies(run);
}

export function scoreFor(run) {
  return run.score + Math.floor(run.distance / 5);
}
