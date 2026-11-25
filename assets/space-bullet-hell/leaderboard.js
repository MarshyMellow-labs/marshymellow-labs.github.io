const rest = 'https://hnqrptrfxxtuxhawyvge.supabase.co/rest/v1';
const headers = {apikey:'sb_publishable_anROZEas9WH0SKrywRbG9Q_1zywb3ia'};
const query = '?select=player_name,score,distance&order=distance.desc,score.desc,created_at.asc,run_id.asc&limit=10';
const visitorKey = 'marshymellow.space-bullet-hell.visitor';
const sessionVisitor = crypto.randomUUID();

function visitorId() {
  try {
    const storage = window.MarshyStorage || localStorage;
    const saved = storage.getItem(visitorKey);
    if (saved) return saved;
    storage.setItem(visitorKey,sessionVisitor);
  } catch {
    // Keep the same ID for this session if browser storage is unavailable.
  }
  return sessionVisitor;
}

export async function listScores(signal) {
  const response = await fetch(rest + '/space_bullet_hell_scores' + query, {headers, signal});
  if (!response.ok) throw new Error('Leaderboard unavailable');
  return response.json();
}

export async function postScore({run_id, player_name, score, distance}) {
  const response = await fetch(rest + '/rpc/submit_space_bullet_hell_score', {
    method: 'POST',
    headers: {...headers, 'Content-Type': 'application/json'},
    body: JSON.stringify({
      p_run_id:run_id, p_player_name:player_name, p_score:score,
      p_distance:distance, p_visitor:visitorId(),
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => { throw new Error('Could not post the score. Try again.'); });
  if (response.ok) return;
  const error = await response.json().catch(() => null);
  if (error?.message === 'too_many_space_bullet_hell_scores') {
    throw new Error('Too many scores submitted recently. Try again in a few minutes.');
  }
  throw new Error('Could not post the score. Try again.');
}
