export const barnBlizzardTheme = {
  id: 'barn-blizzard',
  label: 'Barn Blizzard',
  className: 'theme-barn-blizzard',
  backgroundVideo: '/videos/farm-winter.mp4',
  music: '/sounds/winter-music.mp3',
  audioLayers: [
    {
      id: 'winter-music',
      path: '/sounds/winter-music.mp3',
      volume: 0.2,
      loop: true,
    },
    {
      id: 'winter-ambient',
      path: '/sounds/winter.mp3',
      volume: 0.28,
      loop: true,
    },
  ],
  introTitle: 'Barn Blizzard',
  introSubtitle: 'The pasture is frozen. Match fast before the farm freezes over!',
  introEmoji: '❄️',
  specialBadge: '❄️ Special Level',
  skipIntro: true,
  effects: {
    snow: true,
    alien: false,
  },
};
