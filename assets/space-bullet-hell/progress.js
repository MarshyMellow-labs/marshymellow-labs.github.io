const prefix = 'marshymellow.space-bullet-hell.';
const bestKey = prefix + 'best';
const bonusPieces = {
  wingman: ['wingman-beacon','wingman-relay'],
  range: ['range-lens','range-module'],
};
const allPieces = Object.values(bonusPieces).flat();
let sessionBest = 0;

function hasSecret(name) {
  try { return localStorage.getItem(prefix + 'secret.' + name) === 'found'; }
  catch { return false; }
}

export function collectPiece(name) {
  try {
    localStorage.setItem(prefix + 'secret.' + name,'found');
    return true;
  } catch { return false; }
}

export function hasPiece(name) {
  return allPieces.includes(name) && hasSecret(name);
}

export function upgradeProgressLabel(bonuses = loadSecrets()) {
  return (bonuses.wingman + bonuses.range) + ' of ' + allPieces.length + ' upgrades collected';
}

export const loadSecrets = () => ({
  wingman: bonusPieces.wingman.filter(hasPiece).length,
  range: bonusPieces.range.filter(hasPiece).length,
});

function savedDistance(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function bestDistance() {
  try {
    sessionBest = Math.max(sessionBest,savedDistance(Number(localStorage.getItem(bestKey))));
  } catch {
    // Keep the current session's best when saved data is unavailable.
  }
  return sessionBest;
}

export function recordBest(distance) {
  sessionBest = Math.max(bestDistance(),distance);
  try { localStorage.setItem(bestKey,String(sessionBest)); }
  catch { /* The current session still remembers the record. */ }
  return sessionBest;
}
