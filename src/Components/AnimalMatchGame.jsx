'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
const BACKGROUND_MUSIC_PATH = '/sounds/background-music.mp3';
const BACKGROUND_MUSIC_VOLUME = 0.2;
const CHEERING_SOUND_PATH = '/sounds/cheering.mp3';
const FIREWORKS_SOUND_PATH = '/sounds/fireworks.mp3';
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
  const [isMuted, setIsMuted] = useState(false);
  const [hasStartedAudio, setHasStartedAudio] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const audioContextRef = useRef(null);
  const backgroundMusicRef = useRef(null);
  const celebrationAudioRefs = useRef([]);
  const celebrationTimeoutRef = useRef(null);
  const hasCelebratedWinRef = useRef(false);

  const startBackgroundMusic = useCallback((ignoreMuted = false) => {
    if (typeof window === 'undefined' || (isMuted && !ignoreMuted)) return;
    if (hasStartedAudio && backgroundMusicRef.current && !backgroundMusicRef.current.paused) return;

    try {
      const music = backgroundMusicRef.current ?? new Audio(BACKGROUND_MUSIC_PATH);
      music.loop = true;
      music.volume = BACKGROUND_MUSIC_VOLUME;
      backgroundMusicRef.current = music;

      const playPromise = music.play();
      if (playPromise) {
        playPromise.catch((error) => {
          console.warn('Background music could not start:', error);
        });
      }

      setHasStartedAudio(true);
    } catch (error) {
      console.warn('Background music could not start:', error);
    }
  }, [hasStartedAudio, isMuted]);

  useEffect(() => {
    return () => {
      if (backgroundMusicRef.current) {
        backgroundMusicRef.current.pause();
        backgroundMusicRef.current = null;
      }
      celebrationAudioRefs.current.forEach((audio) => audio.pause());
      celebrationAudioRefs.current = [];
      if (celebrationTimeoutRef.current) {
        clearTimeout(celebrationTimeoutRef.current);
      }
    };
  }, []);

  const playTone = useCallback((frequency, duration = 0.08, type = 'sine') => {
    if (typeof window === 'undefined' || isMuted) return;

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
  }, [isMuted]);

  const playAnimalSound = useCallback((animal) => {
    if (typeof window === 'undefined' || isMuted) return;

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
  }, [isMuted]);

  const playWinCelebrationSounds = useCallback(() => {
    if (typeof window === 'undefined' || isMuted) return;

    try {
      const cheering = new Audio(CHEERING_SOUND_PATH);
      const fireworks = new Audio(FIREWORKS_SOUND_PATH);

      cheering.volume = 0.75;
      fireworks.volume = 0.65;
      celebrationAudioRefs.current = [cheering, fireworks];

      cheering.play().catch(() => {});
      fireworks.play().catch(() => {});
    } catch {
      // Celebration sounds are optional and should not break gameplay.
    }
  }, [isMuted]);

  const startNewGame = useCallback(() => {
    startBackgroundMusic();
    hasCelebratedWinRef.current = false;
    if (celebrationTimeoutRef.current) {
      clearTimeout(celebrationTimeoutRef.current);
      celebrationTimeoutRef.current = null;
    }
    celebrationAudioRefs.current.forEach((audio) => audio.pause());
    celebrationAudioRefs.current = [];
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
    setShowFireworks(false);
  }, [startBackgroundMusic]);

  const toggleAudio = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);

    if (nextMuted) {
      backgroundMusicRef.current?.pause();
      celebrationAudioRefs.current.forEach((audio) => audio.pause());
      celebrationAudioRefs.current = [];
      return;
    }

    startBackgroundMusic(true);
  }, [isMuted, startBackgroundMusic]);

  const finishTurn = useCallback((nextScore, nextMovesLeft) => {
    if (nextScore >= GOAL_SCORE) {
      setGameState('won');
      setMessage('You won! Great matching.');
      if (!hasCelebratedWinRef.current) {
        hasCelebratedWinRef.current = true;
        setShowFireworks(true);
        playWinCelebrationSounds();
        playTone(740, 0.14, 'triangle');
        setTimeout(() => playTone(980, 0.16, 'triangle'), 120);

        celebrationTimeoutRef.current = setTimeout(() => {
          setShowFireworks(false);
          celebrationTimeoutRef.current = null;
        }, 4500);
      }
      return;
    }

    if (nextMovesLeft <= 0) {
      setGameState('lost');
      setMessage('Out of moves! Try again.');
      playTone(180, 0.18, 'sawtooth');
      return;
    }

    setMessage(`Keep going. ${nextMovesLeft} moves left.`);
  }, [playTone, playWinCelebrationSounds]);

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

    startBackgroundMusic();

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
      {showFireworks && (
        <div className="fireworks-overlay" aria-hidden="true">
          <div className="firework firework-1" />
          <div className="firework firework-2" />
          <div className="firework firework-3" />
          <div className="firework firework-4" />
          <div className="firework firework-5" />
          <div className="firework-star star-1">★</div>
          <div className="firework-star star-2">★</div>
          <div className="firework-star star-3">✦</div>
          <div className="firework-star star-4">✦</div>
        </div>
      )}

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

      <button
        className="audio-toggle-button"
        onClick={toggleAudio}
        type="button"
        aria-pressed={isMuted}
      >
        {isMuted ? 'Muted' : 'Sound On'}
      </button>

      <p className="game-instructions">
        Tap an animal, then tap a neighbor to swap. Valid swaps clear matches and can trigger cascades.
      </p>
    </section>
  );
}
