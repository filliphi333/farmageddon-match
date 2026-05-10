'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ANIMAL_COLORS,
  GRID_SIZE,
  POINTS_PER_TILE,
  activateSpecialTile,
  applyGravityAndRefill,
  areAdjacent,
  createSpecialTile,
  createRandomGrid,
  detectSpecialMatch,
  findAllMatches,
  findPossibleMove,
  getTileAnimal,
  getTileKey,
  getTileSpecial,
  hasAvailableMoves,
  removeMatches,
  shuffleGrid,
  swapTiles,
} from '@/utils/match3Logic';
import { LEVELS } from '@/utils/levelConfig';
import {
  getBestScore,
  getScoreHistory,
  saveScoreEntry,
} from '@/utils/scoreStorage';
import {
  cleanupSoundManager,
  playAnimalSound,
  playSound,
  setMuted as setSoundMuted,
  startBackgroundMusic,
  stopBackgroundMusic,
} from '@/utils/soundManager';
import BarnBlizzardEffects from '@/components/themes/BarnBlizzardEffects';
import AlienMoovasionEffects from '@/components/themes/AlienMoovasionEffects';
import ThemeIntroOverlay from '@/components/themes/ThemeIntroOverlay';

const STORAGE_KEY = 'farmageddon-highest-unlocked-level';
const DEFAULT_BACKGROUND_MUSIC = '/sounds/background-music.mp3';
// TEMP TESTING: unlock all levels while developing special themes.
// Re-enable progression locking before production.
const TEMP_UNLOCK_ALL_LEVELS = true;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getThemeAudioConfig = (theme) => (
  theme?.audioLayers ?? theme?.music ?? DEFAULT_BACKGROUND_MUSIC
);

const getMainMatchedAnimal = (grid, matches) => {
  const firstMatch = matches.values().next().value;
  if (!firstMatch) return null;

  const [row, col] = firstMatch.split(',').map(Number);
  return getTileAnimal(grid[row]?.[col]);
};

const getSavedHighestUnlockedLevelIndex = () => {
  if (typeof window === 'undefined') return 0;

  try {
    const savedLevelIndex = Number.parseInt(window.localStorage.getItem(STORAGE_KEY) ?? '0', 10);
    if (!Number.isFinite(savedLevelIndex)) return 0;

    return Math.min(Math.max(savedLevelIndex, 0), LEVELS.length - 1);
  } catch {
    return 0;
  }
};

export default function AnimalMatchGame({ onThemeChange }) {
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [highestUnlockedLevelIndex, setHighestUnlockedLevelIndex] = useState(
    getSavedHighestUnlockedLevelIndex,
  );
  const currentLevel = LEVELS[currentLevelIndex];
  const currentTheme = currentLevel.theme;
  const goalScore = currentLevel.goalScore;
  const [grid, setGrid] = useState(() => createRandomGrid());
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(LEVELS[0].moves);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState(
    `Reach ${LEVELS[0].goalScore} points in ${LEVELS[0].moves} moves.`,
  );
  const [gameState, setGameState] = useState('playing');
  const [isBusy, setIsBusy] = useState(false);
  const [matchingTiles, setMatchingTiles] = useState(() => new Set());
  const [shakingTiles, setShakingTiles] = useState(() => new Set());
  const [freshTiles, setFreshTiles] = useState(() => new Set());
  const [swapTilesState, setSwapTilesState] = useState(() => new Set());
  const [scorePulse, setScorePulse] = useState(false);
  const [floatingScore, setFloatingScore] = useState(null);
  const [isShuffling, setIsShuffling] = useState(false);
  const [hintTiles, setHintTiles] = useState(() => new Set());
  const [isMuted, setIsMuted] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [showFireworks, setShowFireworks] = useState(false);
  const [scoreHistory, setScoreHistory] = useState([]);
  const [playerName, setPlayerName] = useState('');
  const [showSaveScore, setShowSaveScore] = useState(false);
  const [bestScore, setBestScore] = useState(0);
  const [hasSavedScore, setHasSavedScore] = useState(false);
  const celebrationTimeoutRef = useRef(null);
  const introTimeoutRef = useRef(null);
  const hintTimerRef = useRef(null);
  const hasCelebratedWinRef = useRef(false);

  useEffect(() => {
    return () => {
      cleanupSoundManager();
      if (hintTimerRef.current) {
        clearTimeout(hintTimerRef.current);
      }
      if (celebrationTimeoutRef.current) {
        clearTimeout(celebrationTimeoutRef.current);
      }
      if (introTimeoutRef.current) {
        clearTimeout(introTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    onThemeChange?.(currentTheme);
  }, [currentTheme, onThemeChange]);

  useEffect(() => {
    const loadScoresTimer = setTimeout(() => {
      setScoreHistory(getScoreHistory());
      setBestScore(getBestScore());
    }, 0);

    return () => clearTimeout(loadScoresTimer);
  }, []);

  const unlockLevel = useCallback((levelIndex) => {
    setHighestUnlockedLevelIndex((current) => {
      const nextUnlockedLevelIndex = Math.max(
        current,
        Math.min(levelIndex, LEVELS.length - 1),
      );

      try {
        window.localStorage.setItem(STORAGE_KEY, String(nextUnlockedLevelIndex));
      } catch {
        // Progress persistence is optional; storage failures should not affect gameplay.
      }

      return nextUnlockedLevelIndex;
    });
  }, []);

  const clearHint = useCallback(() => {
    setHintTiles(new Set());

    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  const startIntro = useCallback((theme = currentTheme) => {
    clearHint();
    if (introTimeoutRef.current) {
      clearTimeout(introTimeoutRef.current);
      introTimeoutRef.current = null;
    }

    if (theme?.skipIntro) {
      setShowIntro(false);
      return;
    }

    const introAudio = theme?.customIntro?.sound ? playSound(theme.customIntro.sound) : null;

    setShowIntro(true);
    introTimeoutRef.current = setTimeout(() => {
      if (introAudio) {
        introAudio.pause();
        introAudio.currentTime = 0;
      }
      setShowIntro(false);
      introTimeoutRef.current = null;
      if (theme?.customIntro) {
        startBackgroundMusic(getThemeAudioConfig(theme));
      }
    }, theme?.customIntro?.duration ?? 3000);
  }, [clearHint, currentTheme]);

  useEffect(() => {
    introTimeoutRef.current = setTimeout(() => {
      setShowIntro(false);
      introTimeoutRef.current = null;
    }, 3000);

    return () => {
      if (introTimeoutRef.current) {
        clearTimeout(introTimeoutRef.current);
        introTimeoutRef.current = null;
      }
    };
  }, []);

  const scheduleHint = useCallback((currentGrid = grid, options = {}) => {
    const {
      ignoreBusy = false,
      ignoreGameState = false,
      ignoreShuffling = false,
    } = options;

    if (!ignoreGameState && gameState !== 'playing') return;
    if (!ignoreBusy && isBusy) return;
    if (!ignoreShuffling && isShuffling) return;
    if (showIntro) return;

    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
    }

    hintTimerRef.current = setTimeout(() => {
      const possibleMove = findPossibleMove(currentGrid);
      if (!possibleMove) return;

      setHintTiles(new Set([
        getTileKey(possibleMove.from.row, possibleMove.from.col),
        getTileKey(possibleMove.to.row, possibleMove.to.col),
      ]));
    }, 5000);
  }, [gameState, grid, isBusy, isShuffling, showIntro]);

  useEffect(() => {
    scheduleHint(grid);

    return () => {
      if (hintTimerRef.current) {
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
    };
  }, [grid, scheduleHint]);

  const resetLevel = useCallback((levelIndex = currentLevelIndex) => {
    const level = LEVELS[levelIndex];
    if (!level.theme?.customIntro) {
      startBackgroundMusic(getThemeAudioConfig(level.theme));
    } else {
      stopBackgroundMusic();
    }
    clearHint();
    startIntro(level.theme);
    const newGrid = createRandomGrid();
    hasCelebratedWinRef.current = false;
    if (celebrationTimeoutRef.current) {
      clearTimeout(celebrationTimeoutRef.current);
      celebrationTimeoutRef.current = null;
    }
    setCurrentLevelIndex(levelIndex);
    setGrid(newGrid);
    setScore(0);
    setMovesLeft(level.moves);
    setSelected(null);
    setMessage(`Reach ${level.goalScore} points in ${level.moves} moves.`);
    setGameState('playing');
    setIsBusy(false);
    setMatchingTiles(new Set());
    setShakingTiles(new Set());
    setFreshTiles(new Set());
    setSwapTilesState(new Set());
    setFloatingScore(null);
    setIsShuffling(false);
    setShowFireworks(false);
    setPlayerName('');
    setShowSaveScore(false);
    setHasSavedScore(false);
    scheduleHint(newGrid, {
      ignoreBusy: true,
      ignoreGameState: true,
      ignoreShuffling: true,
    });
  }, [clearHint, currentLevelIndex, scheduleHint, startIntro]);

  const startNewGame = useCallback(() => {
    resetLevel(currentLevelIndex);
  }, [currentLevelIndex, resetLevel]);

  const goToNextLevel = useCallback(() => {
    const nextLevelIndex = currentLevelIndex + 1;
    if (nextLevelIndex < LEVELS.length) {
      unlockLevel(nextLevelIndex);
      resetLevel(nextLevelIndex);
      return;
    }

    resetLevel(0);
  }, [currentLevelIndex, resetLevel, unlockLevel]);

  const selectLevel = useCallback((levelIndex) => {
    if (!TEMP_UNLOCK_ALL_LEVELS && levelIndex > highestUnlockedLevelIndex) return;
    resetLevel(levelIndex);
  }, [highestUnlockedLevelIndex, resetLevel]);

  const toggleAudio = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    setSoundMuted(nextMuted);
  }, [isMuted]);

  const finishTurn = useCallback((nextScore, nextMovesLeft) => {
    if (nextScore >= goalScore) {
      clearHint();
      setGameState('won');
      setMessage(
        currentLevelIndex === LEVELS.length - 1
          ? 'You completed all levels!'
          : 'Level complete! Great matching.',
      );
      if (nextScore > 0) {
        setShowSaveScore(true);
      }
      unlockLevel(currentLevelIndex + 1);
      if (!hasCelebratedWinRef.current) {
        hasCelebratedWinRef.current = true;
        setShowFireworks(true);
        playSound('cheering');
        playSound('fireworks');
        playSound('winTone');
        setTimeout(() => playSound('winToneHigh'), 120);

        celebrationTimeoutRef.current = setTimeout(() => {
          setShowFireworks(false);
          celebrationTimeoutRef.current = null;
        }, 4500);
      }
      return;
    }

    if (nextMovesLeft <= 0) {
      clearHint();
      setGameState('lost');
      setMessage('Out of moves! Try again.');
      if (nextScore > 0) {
        setShowSaveScore(true);
      }
      playSound('loseTone');
      return;
    }

    setMessage(`Keep going. ${nextMovesLeft} moves left.`);
  }, [
    clearHint,
    currentLevelIndex,
    goalScore,
    unlockLevel,
  ]);

  const addScore = useCallback((points) => {
    setScore((currentScore) => currentScore + points);
    setScorePulse(true);
    setFloatingScore(points);
    setTimeout(() => setScorePulse(false), 260);
    setTimeout(() => setFloatingScore(null), 650);
  }, []);

  const runCascade = useCallback(async (startingGrid, options = {}) => {
    const { createSpecialFromFirstMatch = false } = options;
    let currentGrid = startingGrid;
    let totalPoints = 0;
    let chain = 0;
    let canCreateSpecial = createSpecialFromFirstMatch;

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
      const specialMatch = canCreateSpecial ? detectSpecialMatch(matches, currentGrid) : null;
      canCreateSpecial = false;

      if (specialMatch) {
        clearedGrid[specialMatch.position.row][specialMatch.position.col] = createSpecialTile(
          specialMatch.animal,
          specialMatch.special,
        );
      }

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
  }, [addScore]);

  const handleTileClick = async (row, col) => {
    if (gameState !== 'playing' || isBusy || showIntro || !getTileAnimal(grid[row][col])) return;

    clearHint();
    startBackgroundMusic(getThemeAudioConfig(currentTheme));

    const clickedTile = { row, col };

    if (!selected) {
      setSelected(clickedTile);
      setMessage('Choose a neighboring animal.');
      playSound('select');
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
      playSound('select');
      return;
    }

    setIsBusy(true);
    setSelected(null);

    const swapKeys = new Set([
      getTileKey(selected.row, selected.col),
      getTileKey(clickedTile.row, clickedTile.col),
    ]);
    setSwapTilesState(swapKeys);
    playSound('move');

    const selectedTile = grid[selected.row][selected.col];
    const targetTile = grid[clickedTile.row][clickedTile.col];
    const selectedSpecial = getTileSpecial(selectedTile);
    const targetSpecial = getTileSpecial(targetTile);
    const swappedGrid = swapTiles(grid, selected, clickedTile);
    setGrid(swappedGrid);
    await sleep(180);

    if (selectedSpecial || targetSpecial) {
      const clearedTiles = new Set();

      if (selectedSpecial) {
        const activatedTiles = activateSpecialTile(
          selectedTile,
          clickedTile,
          swappedGrid,
          getTileAnimal(targetTile),
        );
        activatedTiles.forEach((tileKey) => clearedTiles.add(tileKey));
      }

      if (targetSpecial) {
        const activatedTiles = activateSpecialTile(
          targetTile,
          selected,
          swappedGrid,
          getTileAnimal(selectedTile),
        );
        activatedTiles.forEach((tileKey) => clearedTiles.add(tileKey));
      }

      const nextMovesLeft = movesLeft - 1;
      const specialPoints = clearedTiles.size * POINTS_PER_TILE;
      setMovesLeft(nextMovesLeft);
      setMessage(`Power-up! +${specialPoints}`);
      setMatchingTiles(clearedTiles);
      playSound('powerup');
      await sleep(300);

      const clearedGrid = removeMatches(swappedGrid, clearedTiles);
      setGrid(clearedGrid);
      setMatchingTiles(new Set());
      await sleep(120);

      const { newGrid: refilledGrid, newTiles } = applyGravityAndRefill(clearedGrid);
      setFreshTiles(newTiles);
      setGrid(refilledGrid);
      addScore(specialPoints);
      await sleep(330);
      setFreshTiles(new Set());

      const { newGrid, points } = await runCascade(refilledGrid);
      const nextScore = score + specialPoints + points;
      let finalGrid = newGrid;

      if (nextScore < goalScore && nextMovesLeft > 0 && !hasAvailableMoves(finalGrid)) {
        setMessage('No moves left. Shuffling the board!');
        setIsShuffling(true);
        await sleep(500);

        finalGrid = shuffleGrid(finalGrid);
        setGrid(finalGrid);

        await sleep(400);
        setIsShuffling(false);
      }

      setSwapTilesState(new Set());
      finishTurn(nextScore, nextMovesLeft);
      setIsBusy(false);
      if (nextScore < goalScore && nextMovesLeft > 0) {
        scheduleHint(finalGrid, {
          ignoreBusy: true,
          ignoreShuffling: true,
        });
      }
      return;
    }

    if (findAllMatches(swappedGrid).size === 0) {
      setMessage('No match. Try another swap.');
      setShakingTiles(swapKeys);
      playSound('invalid');
      await sleep(360);
      setShakingTiles(new Set());
      setGrid(grid);
      await sleep(130);
      setSwapTilesState(new Set());
      setIsBusy(false);
      scheduleHint(grid, { ignoreBusy: true });
      return;
    }

    const nextMovesLeft = movesLeft - 1;
    setMovesLeft(nextMovesLeft);

    const { newGrid, points } = await runCascade(swappedGrid, {
      createSpecialFromFirstMatch: true,
    });
    const nextScore = score + points;
    let finalGrid = newGrid;

    if (nextScore < goalScore && nextMovesLeft > 0 && !hasAvailableMoves(finalGrid)) {
      setMessage('No moves left. Shuffling the board!');
      setIsShuffling(true);
      await sleep(500);

      finalGrid = shuffleGrid(finalGrid);
      setGrid(finalGrid);

      await sleep(400);
      setIsShuffling(false);
    }

    setSwapTilesState(new Set());
    finishTurn(nextScore, nextMovesLeft);
    setIsBusy(false);
    if (nextScore < goalScore && nextMovesLeft > 0) {
      scheduleHint(finalGrid, {
        ignoreBusy: true,
        ignoreShuffling: true,
      });
    }
  };

  const isTileSelected = (row, col) => selected?.row === row && selected?.col === col;
  const isTileMatching = (row, col) => matchingTiles.has(getTileKey(row, col));
  const isTileShaking = (row, col) => shakingTiles.has(getTileKey(row, col));
  const isTileFresh = (row, col) => freshTiles.has(getTileKey(row, col));
  const isTileSwapping = (row, col) => swapTilesState.has(getTileKey(row, col));
  const isTileHinted = (row, col) => hintTiles.has(getTileKey(row, col));
  const progress = Math.min((score / goalScore) * 100, 100);
  const isFinalLevel = currentLevelIndex === LEVELS.length - 1;

  const handleSaveScore = () => {
    if (hasSavedScore || score <= 0) return;

    const updatedHistory = saveScoreEntry({
      name: playerName.trim().slice(0, 20) || 'Player',
      score,
      level: currentLevel.level,
      levelLabel: currentLevel.label,
      date: new Date().toISOString(),
    });

    setScoreHistory(updatedHistory);
    setBestScore(getBestScore());
    setHasSavedScore(true);
    setShowSaveScore(false);
  };

  return (
    <section className={`game-shell ${currentTheme.className}`} aria-label="Animal match-3 game">
      {currentTheme.id === 'barn-blizzard' && <BarnBlizzardEffects />}
      {currentTheme.id === 'alien-moovasion' && <AlienMoovasionEffects />}
      {showIntro && <ThemeIntroOverlay theme={currentTheme} level={currentLevel} />}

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

      <div className="level-badge">
        Level {currentLevel.level}: {currentLevel.label}
      </div>

      {currentTheme.specialBadge && (
        <div className="special-level-badge">{currentTheme.specialBadge}</div>
      )}

      <div className="best-score-badge">Best: {bestScore}</div>

      <div className="game-hud" aria-live="polite">
        <div className={`stat-card stat-card-score ${scorePulse ? 'score-pop' : ''}`}>
          <span className="stat-label">Score</span>
          <strong>{score}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Goal</span>
          <strong>{goalScore}</strong>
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
          className={`game-board ${isShuffling ? 'board-shuffling' : ''}`}
          style={{ '--grid-size': GRID_SIZE }}
          aria-disabled={gameState !== 'playing' || isBusy || showIntro}
        >
          {grid.map((rowItems, rowIndex) =>
            rowItems.map((tile, colIndex) => {
              const animal = getTileAnimal(tile);
              const special = getTileSpecial(tile);

              return (
                <button
                  className={[
                    'animal-tile',
                    animal ? ANIMAL_COLORS[animal] : 'tile-empty',
                    special ? `tile-special-${special}` : '',
                    isTileSelected(rowIndex, colIndex) ? 'tile-selected' : '',
                    isTileMatching(rowIndex, colIndex) ? 'tile-matching' : '',
                    isTileShaking(rowIndex, colIndex) ? 'tile-shaking' : '',
                    isTileFresh(rowIndex, colIndex) ? 'tile-fresh' : '',
                    isTileSwapping(rowIndex, colIndex) ? 'tile-swapping' : '',
                    isTileHinted(rowIndex, colIndex) ? 'tile-hint' : '',
                  ].join(' ')}
                  disabled={gameState !== 'playing' || isBusy || showIntro || !animal}
                  key={`${rowIndex}-${colIndex}`}
                  onClick={() => handleTileClick(rowIndex, colIndex)}
                  type="button"
                  aria-label={`Animal tile ${rowIndex + 1}, ${colIndex + 1}${special ? `, ${special} power-up` : ''}${isTileSelected(rowIndex, colIndex) ? ', selected' : ''}`}
                >
                  {animal}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {floatingScore !== null && <div className="floating-score">+{floatingScore}</div>}

      <button className="new-game-button" onClick={startNewGame} type="button">
        {gameState === 'lost' ? 'Retry Level' : 'New Game'}
      </button>

      {gameState === 'won' && (
        <button className="next-level-button" onClick={goToNextLevel} type="button">
          {isFinalLevel ? 'Play Again' : 'Next Level'}
        </button>
      )}

      {showSaveScore && !hasSavedScore && (
        <div className="save-score-panel">
          <span className="save-score-title">Save your score</span>
          <input
            className="score-name-input"
            maxLength={20}
            onChange={(event) => setPlayerName(event.target.value)}
            placeholder="Your name"
            type="text"
            value={playerName}
          />
          <button className="save-score-button" onClick={handleSaveScore} type="button">
            Save Score
          </button>
        </div>
      )}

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

      <div className="level-select" aria-label="Level select">
        {LEVELS.map((level, index) => {
          const isLocked = TEMP_UNLOCK_ALL_LEVELS ? false : index > highestUnlockedLevelIndex;

          return (
            <button
              className={[
                'level-select-button',
                index === currentLevelIndex ? 'level-select-button-active' : '',
                isLocked ? 'level-select-button-locked' : '',
              ].join(' ')}
              disabled={isLocked}
              key={level.level}
              onClick={() => selectLevel(index)}
              type="button"
            >
              {isLocked ? `🔒 Level ${level.level}` : `Level ${level.level}`}
            </button>
          );
        })}
      </div>

      {scoreHistory.length > 0 && (
        <div className="local-leaderboard">
          <div className="local-leaderboard-title">Local Top Scores</div>
          {scoreHistory.map((entry, index) => (
            <div className="local-score-row" key={`${entry.date}-${entry.name}-${entry.score}`}>
              <span>{index + 1}. {entry.name}</span>
              <strong>{entry.score}</strong>
              <span>Level {entry.level}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
