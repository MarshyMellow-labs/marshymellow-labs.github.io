export const width = 640;
export const height = 650;

export const shipTypes = {
  scout: {hp: 2, radius: 13, speed: 101, delay: 1.95, score: 40},
  skimmer: {hp: 4, radius: 16, speed: 80, delay: 2.05, score: 65},
  interceptor: {hp: 4, radius: 15, speed: 97, delay: 0, score: 90},
  lancer: {hp: 6, radius: 19, speed: 53, delay: 1.8, score: 95},
  minelayer: {hp: 7, radius: 18, speed: 53, delay: 1.7, score: 110},
  weaver: {hp: 8, radius: 21, speed: 49, delay: 2.05, score: 120},
  rail: {hp: 12, radius: 22, speed: 53, delay: 0, score: 150},
  fortress: {hp: 17, radius: 27, speed: 40, delay: 1.8, score: 170},
  carrier: {hp: 24, radius: 30, speed: 38, delay: 2.9, score: 240},
  boss: {hp: 103, radius: 46, speed: 74, delay: 0.76, score: 825},
};

const hostileSpeedScale = .65;

const timeline = [
  [0, 'scout'], [6, 'skimmer'], [12, 'interceptor'], [18, 'lancer'], [25, 'minelayer'],
  [33, 'weaver'], [44, 'rail'], [54, 'fortress'], [66, 'carrier'],
];
const flagships = [
  'Harbinger', 'Prism Warden', 'Hive Crown', 'Anchor Leviathan', 'Null Cathedral', 'Rift Serpent',
];

export const threatTier = elapsed => 1 + Math.floor(elapsed / 30);
const fleetLimit = elapsed => Math.min(48, 9 + threatTier(elapsed) * 3);
const latePressure = elapsed => Math.max(0,(elapsed - 105) / 70);
const barrageLimit = elapsed => Math.min(200, 44 + Math.floor(elapsed * .65));
const clamp = (x, min, max) => Math.max(min, Math.min(x, max));

function addEnemy(run, kind, x, random, y = -shipTypes[kind].radius * 1.4) {
  const spec = shipTypes[kind];
  const late = latePressure(run.elapsed);
  const scale = 1 + run.elapsed / (kind === 'boss' ? 143 : 106) + .58 * late ** 1.35;
  const bossIndex = run.bosses;
  const elite = kind !== 'boss' && late > 0 && random() < Math.min(.72,late * .28);
  const hp = Math.ceil(spec.hp * scale * (elite ? 1.42 : 1) + (kind === 'boss' ? bossIndex * 24 : 0));
  const enemy = {
    kind, x, baseX: x, y, hp, maxHp: hp, radius: spec.radius,
    age: 0, phase: random() * Math.PI * 2, volley: 0, elite,
    timer: (run.elapsed < 6 ? 1.23 : .75) + random() * .77,
    name: kind === 'boss' ? flagships[bossIndex % flagships.length] : '',
    variant: bossIndex % flagships.length,
  };
  run.enemies.push(enemy);
  return enemy;
}

function chooseShip(unlocked, tier, random) {
  // Later arrivals gain weight with threat, while every unlocked ship stays in the mix.
  const weights = unlocked.map((_, index) => 1 + index * .09 * Math.min(7, tier - 1));
  let choice = random() * weights.reduce((total, weight) => total + weight, 0);
  const index = weights.findIndex(weight => (choice -= weight) < 0);
  return unlocked[index][1];
}

function spawnSquad(run, kind, count, random) {
  const x = kind === 'interceptor' ? (random() < .5 ? 64 : width - 64) : 88 + random() * (width - 176);
  for (let index = 0; index < count; index += 1) {
    const enemy = addEnemy(run, kind, x + (index - (count - 1) / 2) * 43, random);
    enemy.y -= index * 21;
  }
}

export function addEnemies(run, dt, random) {
  const {elapsed} = run;
  let hasBoss = run.enemies.some(enemy => enemy.kind === 'boss' && enemy.hp > 0);
  if (!hasBoss && elapsed >= run.nextBoss) {
    addEnemy(run, 'boss', width / 2, random);
    run.nextBoss = elapsed + 32;
    hasBoss = true;
  }
  run.spawnTimer -= dt;
  const capacity = fleetLimit(elapsed) - run.enemies.length;
  if (run.spawnTimer > 0 || capacity <= 0) return;

  const unlocked = timeline.filter(([time]) => elapsed >= time);
  const tier = threatTier(elapsed);
  const introduce = run.enemyIntroduction < unlocked.length;
  const kind = introduce
    ? unlocked[run.enemyIntroduction++][1]
    : chooseShip(unlocked,tier,random);
  const extra = !introduce && !hasBoss && elapsed >= 30 && random() < Math.min(.65, .08 + (tier - 1) * .09);
  const escorts = !introduce && !hasBoss ? Math.min(2, Math.floor(Math.max(0,tier - 5) / 3)) : 0;
  const count = 1 + Number(kind === 'scout' && !hasBoss && elapsed >= 24) + Number(extra) + escorts;
  spawnSquad(run,kind,Math.min(count,capacity),random);

  // Pair a late specialist with an earlier attacker as density increases.
  if (capacity > count && !hasBoss && tier >= 5 && random() < Math.min(.48,(tier - 4) * .1)) {
    spawnSquad(run,chooseShip(unlocked.slice(0,-2),1,random),1,random);
  }
  if (run.enemyIntroduction === 1 && introduce) {
    run.spawnTimer = 4;
  } else {
    const pace = 1 + elapsed / 75 + latePressure(elapsed) * .45;
    run.spawnTimer = Math.max(.28, (1.58 + random() * .38) / pace) * (hasBoss ? 1.85 : 1);
  }
}

function fire(run, x, y, angle, speed, radius = 4, style = '') {
  if (run.bullets.length >= barrageLimit(run.elapsed)) return;
  const launchSpeed = speed * hostileSpeedScale;
  run.bullets.push({x,y,vx:Math.cos(angle) * launchSpeed,vy:Math.sin(angle) * launchSpeed,radius,style,flightTime:0});
}

function fan(run, enemy, centre, count, spacing, speed, radius) {
  for (let index = 0; index < count; index += 1) {
    fire(run, enemy.x, enemy.y + 9, centre + (index - (count - 1) / 2) * spacing, speed, radius, enemy.kind);
  }
}

function radial(run, enemy, count, speed) {
  for (let index = 0; index < count; index += 1) {
    fire(run, enemy.x, enemy.y, enemy.volley * .28 + index * Math.PI * 2 / count, speed, 4, enemy.kind);
  }
}

function deployEscorts(run, enemy, kind) {
  if (run.enemies.length >= fleetLimit(run.elapsed) - 1) return;
  for (const offset of [-37,37]) {
    addEnemy(run,kind,clamp(enemy.x + offset,23,width - 23),run.random,enemy.y + 13);
  }
}

function dropMine(run, enemy, offset = 0) {
  if (run.mines.length >= Math.min(26, 7 + threatTier(run.elapsed) * 2)) return;
  run.mines.push({
    x:clamp(enemy.x + offset,16,width - 16), y:enemy.y + 16,
    age:0, volley:enemy.volley, kind:'minelayer',
  });
}

function fireRails(run, lanes, y, speed) {
  for (const lane of lanes) {
    for (const offset of [-16,0,16]) {
      fire(run,lane + offset,y,Math.PI / 2,speed,8,'rail');
    }
  }
}

function bossVolley(run, enemy, aim, speed) {
  const urgent = enemy.hp < enemy.maxHp * .47;
  const cycle = enemy.volley % 3;
  const intensity = Math.min(6, Math.floor(run.bosses / 3));
  enemy.timer = (urgent ? .92 : 1.24) / (1 + Math.log1p(run.bosses) * .22);

  switch (enemy.variant) {
    case 1:
      fan(run,enemy,Math.PI / 2 + Math.sin(enemy.volley) * .5,(urgent ? 12 : 9) + intensity,.135,speed + 31,5);
      break;
    case 2:
      radial(run,enemy,(urgent ? 16 : 12) + intensity,speed - 7);
      if (cycle === 0) deployEscorts(run,enemy,urgent ? 'interceptor' : 'skimmer');
      break;
    case 3:
      if (cycle === 0) for (const offset of [-100,0,100]) dropMine(run,enemy,offset);
      fan(run,enemy,aim,(urgent ? 7 : 5) + intensity,.17,speed + 35,5);
      break;
    case 4: {
      const lane = clamp(run.player.x,32,width - 32);
      const side = lane < width / 2 ? 113 : -113;
      enemy.warning = {lanes:urgent ? [lane,lane + side] : [lane],time:.80};
      break;
    }
    case 5:
      radial(run,enemy,(urgent ? 17 : 13) + intensity,speed + 10);
      if (cycle === 0) fan(run,enemy,aim,7 + intensity,.12,speed + 72,5);
      break;
    default:
      if (cycle === 0) radial(run,enemy,(urgent ? 13 : 10) + intensity,speed - 15);
      else fan(run,enemy,aim,(urgent ? 7 : 5) + intensity,.15,speed + 34,6);
  }
}

function flyInterceptor(run, enemy, dt, difficulty) {
  const movementStep = dt * hostileSpeedScale;
  if (enemy.dash > 0) {
    const speed = 325 + difficulty * 33 + (enemy.elite ? 68 : 0);
    enemy.x += Math.cos(enemy.heading) * speed * movementStep;
    enemy.y += Math.sin(enemy.heading) * speed * movementStep;
    enemy.dash -= dt;
    return;
  }
  if (enemy.volley) {
    enemy.y += 142 * movementStep;
    return;
  }
  if (enemy.y < 142) {
    enemy.y += shipTypes.interceptor.speed * movementStep * difficulty;
    return;
  }
  enemy.warning ??= {
    angle: Math.atan2(Math.max(72,run.player.y - enemy.y), run.player.x - enemy.x), time: .65,
  };
  enemy.warning.time -= dt;
  if (enemy.warning.time > 0) return;
  enemy.heading = enemy.warning.angle;
  enemy.warning = null;
  enemy.volley = 1;
  enemy.dash = 1.08;
}

function flyRail(run, enemy, dt, difficulty) {
  const movementStep = dt * hostileSpeedScale;
  const limit = 155 + Math.sin(enemy.phase) * 30;
  if (enemy.y < limit || enemy.volley >= (enemy.elite ? 3 : 2)) {
    enemy.y += shipTypes.rail.speed * movementStep * difficulty;
    return;
  }
  enemy.timer -= dt;
  if (enemy.timer > 0) return;
  enemy.warning ??= {lane:clamp(run.player.x,25,width - 25),time:.78};
  const warning = enemy.warning;
  enemy.x += (warning.lane - enemy.x) * Math.min(1, movementStep * 9);
  warning.time -= dt;
  if (warning.time > 0) return;
  fireRails(run,[warning.lane],enemy.y + 10,490 + difficulty * 45);
  enemy.warning = null;
  enemy.volley += 1;
  enemy.timer = enemy.elite ? .94 : 1.30;
}

export function flyMines(run, dt) {
  run.mines = run.mines.filter(mine => {
    mine.y += 69 * dt;
    mine.age += dt;
    if (mine.y >= height + 12) return false;
    const near = ship => ship.hp > 0 && Math.hypot(ship.x - mine.x, ship.y - mine.y) < 55;
    const armed = mine.age >= .8;
    if (mine.age < 3.2 && !(armed && (near(run.player) || run.allies.some(near)))) return true;
    radial(run, mine, 6, 164 + Math.min(72, run.elapsed * .64));
    return false;
  });
}

export function flyEnemies(run, dt) {
  const movementStep = dt * hostileSpeedScale;
  const difficulty = 1 + 1.7 * run.elapsed / (run.elapsed + 96);
  const cadence = .72 * (1 + Math.log1p(run.elapsed / 73) * .62 + latePressure(run.elapsed) * .27);
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0) continue;
    const spec = shipTypes[enemy.kind];
    const boss = enemy.kind === 'boss';
    enemy.age += movementStep;
    if (enemy.kind === 'interceptor') {
      flyInterceptor(run,enemy,dt,difficulty);
      continue;
    }
    if (enemy.kind === 'rail') {
      flyRail(run,enemy,dt,difficulty);
      continue;
    }
    enemy.y += spec.speed * movementStep * (boss ? 1 : difficulty);
    if (boss) {
      enemy.y = Math.min(109, enemy.y);
      enemy.x = width / 2 + Math.sin(enemy.age * (enemy.variant === 5 ? 1.58 : 1.02)) * 158;
      if (enemy.warning?.lanes) {
        enemy.warning.time -= dt;
        if (enemy.warning.time <= 0) {
          fireRails(run,enemy.warning.lanes,enemy.y + 18,528 + difficulty * 42);
          enemy.warning = null;
        }
        continue;
      }
    } else if (enemy.kind !== 'lancer') {
      const amplitude = enemy.kind === 'skimmer' || enemy.kind === 'weaver' ? 78 : 24;
      enemy.x = enemy.baseX + Math.sin(enemy.age * 2.3 + enemy.phase) * amplitude;
    }
    if (enemy.y < 24 || enemy.y > height - 56 || enemy.x < -10 || enemy.x > width + 10) continue;
    enemy.timer -= dt;
    if (enemy.timer > 0) continue;
    const aim = Math.atan2(run.player.y - enemy.y, run.player.x - enemy.x);
    const speed = 124 + difficulty * 54;
    enemy.volley += 1;
    enemy.timer = spec.delay / cadence / (enemy.elite ? 1.25 : 1);
    if (boss) bossVolley(run, enemy, aim, speed);
    else if (enemy.kind === 'fortress') fan(run, enemy, aim, 5, .25, speed, 5);
    else if (enemy.kind === 'weaver') radial(run, enemy, 6, speed - 17);
    else if (enemy.kind === 'skimmer') fan(run, enemy, aim, run.elapsed >= 48 ? 5 : 3, .22, speed);
    else if (enemy.kind === 'minelayer') dropMine(run,enemy);
    else if (enemy.kind === 'carrier') {
      deployEscorts(run,enemy,'skimmer');
      fan(run,enemy,aim,3,.2,speed - 15,5);
    } else if (enemy.kind === 'lancer') fan(run,enemy,aim,run.elapsed >= 52 ? 3 : 1,.085,speed + 78,5);
    else fan(run,enemy,Math.PI / 2 + clamp(aim - Math.PI / 2, -.33,.33),run.elapsed >= 34 ? 3 : 1,.24,speed - 15);
    if (enemy.elite && enemy.kind !== 'minelayer') fan(run,enemy,aim,2,.18,speed + 18,4);
  }
}
