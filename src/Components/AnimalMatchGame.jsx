'use client';

import { useCallback, useRef, useState } from 'react';
import {
  ANIMAL_COLORS,
  ANIMAL_SOUNDS,
  GRID_SIZE,
  POINTS_PER_TILE,
  applyGravityAndRefill,
  areAdjacent,
  createRandomGrid,
  findAllMatches,
  getTileKey,
  removeMatches,
  swapTiles,
} from '@/utils/match3Logic';

const GOAL_SCORE = 500;
const STARTING_MOVES = 20;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getMainMatchedAnimal = (grid, matches) => {
  const firstMatch = matches.values().next().value;
  if (!firstMatch) return null;

  const [row, col] = firstMatch.split(',').map(Number);
  return grid[row]?.[col] ?? null;
};

export default function AnimalMatchGame() {
  const [grid, setGrid] = useState(() => createRandomGrid());
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(STARTING_MOVES);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState(`Reach ${GOAL_SCORE} points in ${STARTING_MOVES} moves.`);
  const [gameState, setGameState] = useState('playing');
  const [isBusy, setIsBusy] = useState(false);
  const [matchingTiles, setMatchingTiles] = useState(() => new Set());
  const [shakingTiles, setShakingTiles] = useState(() => new Set());
  const [freshTiles, setFreshTiles] = useState(() => new Set());
  const [swapTilesState, setSwapTilesState] = useState(() => new Set());
  const [scorePulse, setScorePulse] = useState(false);
  const [floatingScore, setFloatingScore] = useState(null);
  const audioContextRef = useRef(null);

  const playTone = useCallback((frequency, duration = 0.08, type = 'sine') => {
    if (typeof window === 'undefined') return;

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      const context = audioContextRef.current ?? new AudioContext();
      audioContextRef.current = context;

      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.055, context.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
    } catch {
      // Sound is optional; browser audio restrictions should not affect gameplay.
    }
  }, []);

  const playAnimalSound = useCallback((animal) => {
    if (typeof window === 'undefined') return;

    const soundPath = ANIMAL_SOUNDS[animal];
    if (!soundPath) return;

    try {
      const audio = new Audio(soundPath);
      audio.volume = 0.72;
      const playPromise = audio.play();

      if (playPromise) {
        playPromise.catch(() => {
          // Missing files, autoplay restrictions, or decode errors should not interrupt gameplay.
        });
      }
    } catch {
      // Animal sounds are optional polish; failed audio should not affect the game.
    }
  }, []);

  const startNewGame = useCallback(() => {
    setGrid(createRandomGrid());
    setScore(0);
    setMovesLeft(STARTING_MOVES);
    setSelected(null);
    setMessage(`Reach ${GOAL_SCORE} points in ${STARTING_MOVES} moves.`);
    setGameState('playing');
    setIsBusy(false);
    setMatchingTiles(new Set());
    setShakingTiles(new Set());
    setFreshTiles(new Set());
    setSwapTilesState(new Set());
    setFloatingScore(null);
  }, []);

  const finishTurn = useCallback((nextScore, nextMovesLeft) => {
    if (nextScore >= GOAL_SCORE) {
      setGameState('won');
      setMessage('You won! Great matching.');
      playTone(740, 0.14, 'triangle');
      setTimeout(() => playTone(980, 0.16, 'triangle'), 120);
      return;
    }

    if (nextMovesLeft <= 0) {
      setGameState('lost');
      setMessage('Out of moves! Try again.');
      playTone(180, 0.18, 'sawtooth');
      return;
    }

    setMessage(`Keep going. ${nextMovesLeft} moves left.`);
  }, [playTone]);

  const addScore = useCallback((points) => {
    setScore((currentScore) => currentScore + points);
    setScorePulse(true);
    setFloatingScore(points);
    setTimeout(() => setScorePulse(false), 260);
    setTimeout(() => setFloatingScore(null), 650);
  }, []);

  const runCascade = useCallback(async (startingGrid) => {
    let currentGrid = startingGrid;
    let totalPoints = 0;
    let chain = 0;

    while (true) {
      const matches = findAllMatches(currentGrid);
      if (matches.size === 0) break;

      chain += 1;
      const points = matches.size * POINTS_PER_TILE;
      totalPoints += points;
      const matchedAnimal = getMainMatchedAnimal(currentGrid, matches);

      setMessage(chain === 1 ? `Match! +${points}` : `Cascade x${chain}! +${points}`);
      setMatchingTiles(matches);
      playAnimalSound(matchedAnimal);
      await sleep(300);

      const clearedGrid = removeMatches(currentGrid, matches);
      setGrid(clearedGrid);
      setMatchingTiles(new Set());
      await sleep(120);

      const { newGrid, newTiles } = applyGravityAndRefill(clearedGrid);
      currentGrid = newGrid;
      setFreshTiles(newTiles);
      setGrid(newGrid);
      addScore(points);
      await sleep(330);
      setFreshTiles(new Set());
    }

    return { newGrid: currentGrid, points: totalPoints };
  }, [addScore, playAnimalSound]);

  const handleTileClick = async (row, col) => {
    if (gameState !== 'playing' || isBusy || !grid[row][col]) return;

    const clickedTile = { row, col };

    if (!selected) {
      setSelected(clickedTile);
      setMessage('Choose a neighboring animal.');
      playTone(440, 0.055);
      return;
    }

    if (selected.row === row && selected.col === col) {
      setSelected(null);
      setMessage('Selection cleared.');
      return;
    }

    if (!areAdjacent(selected, clickedTile)) {
      setSelected(clickedTile);
      setMessage('Pick a tile right next to it.');
      playTone(360, 0.055);
      return;
    }

    setIsBusy(true);
    setSelected(null);

    const swapKeys = new Set([
      getTileKey(selected.row, selected.col),
      getTileKey(clickedTile.row, clickedTile.col),
    ]);
    setSwapTilesState(swapKeys);
    playTone(500, 0.07, 'square');

    const swappedGrid = swapTiles(grid, selected, clickedTile);
    setGrid(swappedGrid);
    await sleep(180);

    if (findAllMatches(swappedGrid).size === 0) {
      setMessage('No match. Try another swap.');
      setShakingTiles(swapKeys);
      playTone(170, 0.12, 'sawtooth');
      await sleep(360);
      setShakingTiles(new Set());
      setGrid(grid);
      await sleep(130);
      setSwapTilesState(new Set());
      setIsBusy(false);
      return;
    }

    const nextMovesLeft = movesLeft - 1;
    setMovesLeft(nextMovesLeft);

    const { points } = await runCascade(swappedGrid);
    const nextScore = score + points;
    setSwapTilesState(new Set());
    finishTurn(nextScore, nextMovesLeft);
    setIsBusy(false);
  };

  const isTileSelected = (row, col) => selected?.row === row && selected?.col === col;
  const isTileMatching = (row, col) => matchingTiles.has(getTileKey(row, col));
  const isTileShaking = (row, col) => shakingTiles.has(getTileKey(row, col));
  const isTileFresh = (row, col) => freshTiles.has(getTileKey(row, col));
  const isTileSwapping = (row, col) => swapTilesState.has(getTileKey(row, col));
  const progress = Math.min((score / GOAL_SCORE) * 100, 100);

  return (
    <section className="game-shell" aria-label="Animal match-3 game">
      <div className="game-hud" aria-live="polite">
        <div className={`stat-card stat-card-score ${scorePulse ? 'score-pop' : ''}`}>
          <span className="stat-label">Score</span>
          <strong>{score}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Goal</span>
          <strong>{GOAL_SCORE}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Moves Left</span>
          <strong>{movesLeft}</strong>
        </div>
      </div>

      <div className="goal-meter" aria-label={`Goal progress ${Math.round(progress)} percent`}>
        <div className="goal-meter-fill" style={{ width: `${progress}%` }} />
      </div>

      <p
        className={`game-message ${
          gameState === 'won' ? 'message-win' : gameState === 'lost' ? 'message-loss' : ''
        }`}
      >
        {message}
      </p>

      <div className="board-wrap">
        <div
          className="game-board"
          style={{ '--grid-size': GRID_SIZE }}
          aria-disabled={gameState !== 'playing' || isBusy}
        >
          {grid.map((rowItems, rowIndex) =>
            rowItems.map((animal, colIndex) => (
              <button
                className={[
                  'animal-tile',
                  animal ? ANIMAL_COLORS[animal] : 'tile-empty',
                  isTileSelected(rowIndex, colIndex) ? 'tile-selected' : '',
                  isTileMatching(rowIndex, colIndex) ? 'tile-matching' : '',
                  isTileShaking(rowIndex, colIndex) ? 'tile-shaking' : '',
                  isTileFresh(rowIndex, colIndex) ? 'tile-fresh' : '',
                  isTileSwapping(rowIndex, colIndex) ? 'tile-swapping' : '',
                ].join(' ')}
                disabled={gameState !== 'playing' || isBusy || !animal}
                key={`${rowIndex}-${colIndex}`}
                onClick={() => handleTileClick(rowIndex, colIndex)}
                type="button"
                aria-label={`Animal tile ${rowIndex + 1}, ${colIndex + 1}${isTileSelected(rowIndex, colIndex) ? ', selected' : ''}`}
              >
                {animal}
              </button>
            )),
          )}
        </div>
      </div>

      {floatingScore !== null && <div className="floating-score">+{floatingScore}</div>}

      <button className="new-game-button" onClick={startNewGame} type="button">
        New Game
      </button>

      <p className="game-instructions">
        Tap an animal, then tap a neighbor to swap. Valid swaps clear matches and can trigger cascades.
      </p>
    </section>
  );
}
