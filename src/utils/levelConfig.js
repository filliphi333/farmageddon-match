import { normalTheme } from '@/utils/themes/normalTheme';
import { barnBlizzardTheme } from '@/utils/themes/barnBlizzardTheme';
import { alienMoovasionTheme } from '@/utils/themes/alienMoovasionTheme';

function getNormalLevelMusic(levelNumber) {
  const index = ((levelNumber - 1) % 5) + 1;
  return `/sounds/music/level-${index}.mp3`;
}

function createNormalLevelTheme(levelNumber) {
  return {
    ...normalTheme,
    music: getNormalLevelMusic(levelNumber),
  };
}

export const LEVELS = [
  {
    level: 1,
    goalScore: 500,
    moves: 20,
    label: 'Beginner Barn',
    theme: createNormalLevelTheme(1),
  },
  {
    level: 2,
    goalScore: 800,
    moves: 22,
    label: 'Pasture Panic',
    theme: createNormalLevelTheme(2),
  },
  {
    level: 3,
    goalScore: 1200,
    moves: 24,
    label: 'Moo Mayhem',
    theme: createNormalLevelTheme(3),
  },
  {
    level: 4,
    goalScore: 1500,
    moves: 22,
    label: 'Barnyard Blitz',
    theme: createNormalLevelTheme(4),
  },
  {
    level: 5,
    goalScore: 2000,
    moves: 20,
    label: 'Farm Frenzy',
    theme: createNormalLevelTheme(5),
  },
  {
    level: 6,
    goalScore: 2500,
    moves: 18,
    label: 'Barn Blizzard',
    theme: barnBlizzardTheme,
  },
  {
    level: 7,
    goalScore: 2800,
    moves: 22,
    label: 'Sunny Restart',
    theme: createNormalLevelTheme(7),
  },
  {
    level: 8,
    goalScore: 3200,
    moves: 21,
    label: 'Critter Rush',
    theme: createNormalLevelTheme(8),
  },
  {
    level: 9,
    goalScore: 3600,
    moves: 20,
    label: 'Barnstorm',
    theme: createNormalLevelTheme(9),
  },
  {
    level: 10,
    goalScore: 4000,
    moves: 19,
    label: 'Final Pasture',
    theme: createNormalLevelTheme(10),
  },
  {
    level: 11,
    goalScore: 4500,
    moves: 18,
    label: 'Alien Moovasion',
    theme: alienMoovasionTheme,
  },
];
