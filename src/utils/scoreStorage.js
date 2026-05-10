const SCORE_STORAGE_KEY = 'farmageddon-score-history';
const MAX_SCORES = 10;

const normalizeEntry = (entry) => ({
  name: String(entry?.name || 'Player').trim().slice(0, 20) || 'Player',
  score: Number(entry?.score) || 0,
  level: Number(entry?.level) || 1,
  levelLabel: String(entry?.levelLabel || ''),
  date: String(entry?.date || new Date().toISOString()),
});

const sortScores = (scores) => {
  return [...scores].sort((first, second) => second.score - first.score);
};

export function getScoreHistory() {
  if (typeof window === 'undefined') return [];

  try {
    const savedScores = window.localStorage.getItem(SCORE_STORAGE_KEY);
    if (!savedScores) return [];

    const parsedScores = JSON.parse(savedScores);
    if (!Array.isArray(parsedScores)) return [];

    return sortScores(parsedScores.map(normalizeEntry)).slice(0, MAX_SCORES);
  } catch {
    return [];
  }
}

export function saveScoreEntry(entry) {
  if (typeof window === 'undefined') return [];

  const updatedScores = sortScores([
    ...getScoreHistory(),
    normalizeEntry(entry),
  ]).slice(0, MAX_SCORES);

  try {
    window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(updatedScores));
  } catch {
    return getScoreHistory();
  }

  return updatedScores;
}

export function getBestScore() {
  return getScoreHistory()[0]?.score ?? 0;
}

export function clearScoreHistory() {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(SCORE_STORAGE_KEY);
  } catch {
    // Local score history is optional; storage failures should not affect gameplay.
  }
}
