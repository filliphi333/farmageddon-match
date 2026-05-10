export const ANIMALS = ['🐱', '🐮', '🐶', '🐘', '🦁', '🐑'];
export const GRID_SIZE = 6;

export const ANIMAL_COLORS = {
  '🐱': 'tile-cat',
  '🐮': 'tile-cow',
  '🐶': 'tile-dog',
  '🐘': 'tile-elephant',
  '🦁': 'tile-lion',
  '🐑': 'tile-sheep',
};

export const ANIMAL_SOUNDS = {
  '🐱': '/sounds/animals/cat.mp3',
  '🐮': '/sounds/animals/cow.mp3',
  '🐶': '/sounds/animals/dog.mp3',
  '🐘': '/sounds/animals/elephant.mp3',
  '🦁': '/sounds/animals/lion.mp3',
  '🐑': '/sounds/animals/sheep.mp3',
};

export const POINTS_PER_TILE = 10;

export const cloneGrid = (grid) => grid.map((row) => [...row]);

export const getTileAnimal = (tile) => {
  return typeof tile === 'string' ? tile : tile?.animal ?? null;
};

export const getTileSpecial = (tile) => {
  return typeof tile === 'string' ? null : tile?.special ?? null;
};

export const createSpecialTile = (animal, type) => {
  return { animal, special: type };
};

const createNormalTile = (animal) => {
  return { animal, special: null };
};

export const createEmptyGrid = () => {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
};

const getRandomAnimal = () => {
  return ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
};

export const createRandomGrid = () => {
  const grid = createEmptyGrid();

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      let animal = getRandomAnimal();

      while (
        (col >= 2 &&
          getTileAnimal(grid[row][col - 1]) === animal &&
          getTileAnimal(grid[row][col - 2]) === animal) ||
        (row >= 2 &&
          getTileAnimal(grid[row - 1][col]) === animal &&
          getTileAnimal(grid[row - 2][col]) === animal)
      ) {
        animal = getRandomAnimal();
      }

      grid[row][col] = createNormalTile(animal);
    }
  }

  return grid;
};

export const getTileKey = (row, col) => `${row},${col}`;

export const parseTileKey = (key) => key.split(',').map(Number);

export const areAdjacent = (first, second) => {
  return Math.abs(first.row - second.row) + Math.abs(first.col - second.col) === 1;
};

export const swapTiles = (grid, first, second) => {
  const nextGrid = cloneGrid(grid);
  [nextGrid[first.row][first.col], nextGrid[second.row][second.col]] = [
    nextGrid[second.row][second.col],
    nextGrid[first.row][first.col],
  ];
  return nextGrid;
};

export const findAllMatches = (grid) => {
  const matches = new Set();
  const rowCount = grid.length;
  const colCount = grid[0]?.length ?? 0;

  for (let row = 0; row < rowCount; row += 1) {
    let runStart = 0;

    for (let col = 1; col <= colCount; col += 1) {
      const current = getTileAnimal(grid[row][col]);
      const previous = getTileAnimal(grid[row][col - 1]);

      if (current !== previous || previous === null || col === colCount) {
        const runLength = col - runStart;
        if (previous !== null && runLength >= 3) {
          for (let matchCol = runStart; matchCol < col; matchCol += 1) {
            matches.add(getTileKey(row, matchCol));
          }
        }
        runStart = col;
      }
    }
  }

  for (let col = 0; col < colCount; col += 1) {
    let runStart = 0;

    for (let row = 1; row <= rowCount; row += 1) {
      const current = getTileAnimal(grid[row]?.[col]);
      const previous = getTileAnimal(grid[row - 1][col]);

      if (current !== previous || previous === null || row === rowCount) {
        const runLength = row - runStart;
        if (previous !== null && runLength >= 3) {
          for (let matchRow = runStart; matchRow < row; matchRow += 1) {
            matches.add(getTileKey(matchRow, col));
          }
        }
        runStart = row;
      }
    }
  }

  return matches;
};

export const removeMatches = (grid, matches) => {
  const nextGrid = cloneGrid(grid);

  for (const match of matches) {
    const [row, col] = parseTileKey(match);
    nextGrid[row][col] = null;
  }

  return nextGrid;
};

export const applyGravityAndRefill = (grid) => {
  const nextGrid = createEmptyGrid();
  const newTiles = new Set();

  for (let col = 0; col < GRID_SIZE; col += 1) {
    const existingAnimals = [];

    for (let row = GRID_SIZE - 1; row >= 0; row -= 1) {
      if (grid[row][col] !== null) {
        existingAnimals.push(grid[row][col]);
      }
    }

    for (let row = GRID_SIZE - 1; row >= 0; row -= 1) {
      const animal = existingAnimals.shift();

      if (animal) {
        nextGrid[row][col] = animal;
      } else {
        nextGrid[row][col] = createNormalTile(getRandomAnimal());
        newTiles.add(getTileKey(row, col));
      }
    }
  }

  return { newGrid: nextGrid, newTiles };
};

const getMatchGroups = (grid) => {
  const groups = [];
  const rowCount = grid.length;
  const colCount = grid[0]?.length ?? 0;

  for (let row = 0; row < rowCount; row += 1) {
    let runStart = 0;

    for (let col = 1; col <= colCount; col += 1) {
      const current = getTileAnimal(grid[row][col]);
      const previous = getTileAnimal(grid[row][col - 1]);

      if (current !== previous || previous === null || col === colCount) {
        const runLength = col - runStart;
        if (previous !== null && runLength >= 3) {
          groups.push({
            animal: previous,
            direction: 'horizontal',
            tiles: Array.from({ length: runLength }, (_, index) => ({
              row,
              col: runStart + index,
            })),
          });
        }
        runStart = col;
      }
    }
  }

  for (let col = 0; col < colCount; col += 1) {
    let runStart = 0;

    for (let row = 1; row <= rowCount; row += 1) {
      const current = getTileAnimal(grid[row]?.[col]);
      const previous = getTileAnimal(grid[row - 1][col]);

      if (current !== previous || previous === null || row === rowCount) {
        const runLength = row - runStart;
        if (previous !== null && runLength >= 3) {
          groups.push({
            animal: previous,
            direction: 'vertical',
            tiles: Array.from({ length: runLength }, (_, index) => ({
              row: runStart + index,
              col,
            })),
          });
        }
        runStart = row;
      }
    }
  }

  return groups;
};

export function detectSpecialMatch(matches, grid) {
  const matchedKeys = new Set(matches);
  const groups = getMatchGroups(grid).filter((group) =>
    group.tiles.every((tile) => matchedKeys.has(getTileKey(tile.row, tile.col))),
  );

  for (const horizontal of groups.filter((group) => group.direction === 'horizontal')) {
    for (const vertical of groups.filter((group) => group.direction === 'vertical')) {
      if (horizontal.animal !== vertical.animal) continue;

      const intersection = horizontal.tiles.find((horizontalTile) =>
        vertical.tiles.some(
          (verticalTile) =>
            verticalTile.row === horizontalTile.row && verticalTile.col === horizontalTile.col,
        ),
      );

      if (intersection) {
        return {
          animal: horizontal.animal,
          special: 'blast',
          position: intersection,
        };
      }
    }
  }

  const longestGroup = groups
    .filter((group) => group.tiles.length >= 4)
    .sort((first, second) => second.tiles.length - first.tiles.length)[0];

  if (!longestGroup) return null;

  const position = longestGroup.tiles[Math.floor(longestGroup.tiles.length / 2)];

  return {
    animal: longestGroup.animal,
    special: longestGroup.tiles.length >= 5 ? 'rainbow' : 'bomb',
    position,
  };
}

export function activateSpecialTile(tile, position, grid, targetAnimal = null) {
  const special = getTileSpecial(tile);
  const animal = targetAnimal ?? getTileAnimal(tile);
  const clearedTiles = new Set();

  if (!special) return clearedTiles;

  if (special === 'bomb') {
    for (let row = position.row - 1; row <= position.row + 1; row += 1) {
      for (let col = position.col - 1; col <= position.col + 1; col += 1) {
        if (row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE) {
          clearedTiles.add(getTileKey(row, col));
        }
      }
    }
    return clearedTiles;
  }

  if (special === 'blast') {
    for (let index = 0; index < GRID_SIZE; index += 1) {
      clearedTiles.add(getTileKey(position.row, index));
      clearedTiles.add(getTileKey(index, position.col));
    }
    return clearedTiles;
  }

  if (special === 'rainbow') {
    for (let row = 0; row < GRID_SIZE; row += 1) {
      for (let col = 0; col < GRID_SIZE; col += 1) {
        if (getTileAnimal(grid[row][col]) === animal) {
          clearedTiles.add(getTileKey(row, col));
        }
      }
    }
    clearedTiles.add(getTileKey(position.row, position.col));
  }

  return clearedTiles;
}

export const processCascade = (grid) => {
  let currentGrid = cloneGrid(grid);
  let scoreGained = 0;
  let hadMatches = false;

  while (true) {
    const matches = findAllMatches(currentGrid);
    if (matches.size === 0) break;

    hadMatches = true;
    scoreGained += matches.size * POINTS_PER_TILE;
    currentGrid = applyGravityAndRefill(removeMatches(currentGrid, matches)).newGrid;
  }

  return { newGrid: currentGrid, scoreGained, hadMatches };
};

export const findPossibleMove = (grid) => {
  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      if (!getTileAnimal(grid[row][col])) continue;

      const current = { row, col };
      const neighbors = [
        { row, col: col + 1 },
        { row: row + 1, col },
      ];

      for (const neighbor of neighbors) {
        if (neighbor.row >= GRID_SIZE || neighbor.col >= GRID_SIZE) continue;
        if (!getTileAnimal(grid[neighbor.row][neighbor.col])) continue;

        const testGrid = swapTiles(grid, current, neighbor);
        if (findAllMatches(testGrid).size > 0) {
          return {
            from: current,
            to: neighbor,
          };
        }
      }
    }
  }

  return null;
};

export const hasAvailableMoves = (grid) => {
  return findPossibleMove(grid) !== null;
};

const shuffleAnimals = (animals) => {
  const shuffled = [...animals];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
};

export const shuffleGrid = (grid) => {
  const animals = grid.flat().filter(Boolean);

  for (let attempts = 0; attempts < 100; attempts += 1) {
    const shuffledAnimals = shuffleAnimals(animals);
    const candidate = createEmptyGrid();

    for (let row = 0; row < GRID_SIZE; row += 1) {
      for (let col = 0; col < GRID_SIZE; col += 1) {
        candidate[row][col] = shuffledAnimals[row * GRID_SIZE + col] ?? createNormalTile(getRandomAnimal());
      }
    }

    if (findAllMatches(candidate).size === 0 && hasAvailableMoves(candidate)) {
      return candidate;
    }
  }

  return createRandomGrid();
};

export const processMove = (grid, row1, col1, row2, col2) => {
  const first = { row: row1, col: col1 };
  const second = { row: row2, col: col2 };

  if (!areAdjacent(first, second)) {
    return { newGrid: grid, scoreGained: 0, isValid: false };
  }

  const swappedGrid = swapTiles(grid, first, second);
  const matches = findAllMatches(swappedGrid);

  if (matches.size === 0) {
    return { newGrid: grid, scoreGained: 0, isValid: false };
  }

  const { newGrid, scoreGained } = processCascade(swappedGrid);
  return { newGrid, scoreGained, isValid: true };
};
