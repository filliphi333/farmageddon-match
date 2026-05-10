import { ANIMAL_SOUNDS } from '@/utils/match3Logic';

const SOUND_PATHS = {
  backgroundMusic: '/sounds/background-music.mp3',
  cheering: '/sounds/cheering.mp3',
  fireworks: '/sounds/fireworks.mp3',
  alienStart: '/sounds/alien-start.mp3',
};

const TONE_SOUNDS = {
  select: { frequency: 440, duration: 0.055, type: 'sine' },
  move: { frequency: 500, duration: 0.07, type: 'square' },
  invalid: { frequency: 170, duration: 0.12, type: 'sawtooth' },
  powerup: { frequency: 660, duration: 0.16, type: 'triangle' },
  winTone: { frequency: 740, duration: 0.14, type: 'triangle' },
  winToneHigh: { frequency: 980, duration: 0.16, type: 'triangle' },
  loseTone: { frequency: 180, duration: 0.18, type: 'sawtooth' },
};

const VOLUMES = {
  backgroundMusic: 0.2,
  cheering: 0.75,
  fireworks: 0.65,
  animal: 0.72,
};

let backgroundLayers = new Map();
let currentAudioLayers = [
  {
    id: 'background-music',
    path: SOUND_PATHS.backgroundMusic,
    volume: VOLUMES.backgroundMusic,
    loop: true,
  },
];
let isMuted = false;
let hasStartedMusic = false;
let audioContext = null;
const activeAudio = new Set();

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;

  audioContext ??= new AudioContext();
  return audioContext;
};

const playTone = ({ frequency, duration, type }) => {
  if (typeof window === 'undefined' || isMuted) return;

  try {
    const context = getAudioContext();
    if (!context) return;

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
    // Sound effects are optional; audio failures should not affect gameplay.
  }
};

const playAudioFile = (path, volume) => {
  if (typeof window === 'undefined' || isMuted || !path) return null;

  try {
    const audio = new Audio(path);
    audio.volume = volume;
    activeAudio.add(audio);

    const removeAudio = () => activeAudio.delete(audio);
    audio.addEventListener('ended', removeAudio, { once: true });
    audio.addEventListener('error', removeAudio, { once: true });

    const playPromise = audio.play();
    if (playPromise) {
      playPromise.catch(() => {
        activeAudio.delete(audio);
      });
    }

    return audio;
  } catch {
    return null;
  }
};

const normalizeAudioLayers = (audioConfig = SOUND_PATHS.backgroundMusic) => {
  const layers = Array.isArray(audioConfig)
    ? audioConfig
    : [{
      id: 'background-music',
      path: audioConfig || SOUND_PATHS.backgroundMusic,
      volume: VOLUMES.backgroundMusic,
      loop: true,
    }];

  const normalizedLayers = layers
    .filter((layer) => layer?.path)
    .map((layer, index) => ({
      id: layer.id || `background-layer-${index}`,
      path: layer.path,
      volume: layer.volume ?? VOLUMES.backgroundMusic,
      loop: layer.loop ?? true,
    }));

  return normalizedLayers.length > 0
    ? normalizedLayers
    : [{
      id: 'background-music',
      path: SOUND_PATHS.backgroundMusic,
      volume: VOLUMES.backgroundMusic,
      loop: true,
    }];
};

const stopLayer = (id, audio) => {
  audio.pause();
  audio.currentTime = 0;
  backgroundLayers.delete(id);
};

export function playSound(name) {
  if (typeof name === 'string' && name.startsWith('/')) {
    return playAudioFile(name, 0.75);
  }

  if (TONE_SOUNDS[name]) {
    playTone(TONE_SOUNDS[name]);
    return null;
  }

  return playAudioFile(SOUND_PATHS[name], VOLUMES[name] ?? 0.7);
}

export function playAnimalSound(animal) {
  playAudioFile(ANIMAL_SOUNDS[animal], VOLUMES.animal);
}

export function startBackgroundMusic(audioConfig = SOUND_PATHS.backgroundMusic) {
  if (typeof window === 'undefined') return;

  const nextAudioLayers = normalizeAudioLayers(audioConfig);
  const nextLayerIds = new Set(nextAudioLayers.map((layer) => layer.id));

  try {
    backgroundLayers.forEach((audio, id) => {
      const nextLayer = nextAudioLayers.find((layer) => layer.id === id);
      if (!nextLayer || audio.dataset.soundPath !== nextLayer.path) {
        stopLayer(id, audio);
      }
    });

    currentAudioLayers = nextAudioLayers;
    hasStartedMusic = true;

    if (isMuted) return;

    nextAudioLayers.forEach((layer) => {
      let audio = backgroundLayers.get(layer.id);

      if (!audio) {
        audio = new Audio(layer.path);
        audio.dataset.soundPath = layer.path;
        backgroundLayers.set(layer.id, audio);
      }

      audio.loop = layer.loop;
      audio.volume = layer.volume;

      if (!audio.paused) return;

      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => {});
      }
    });

    backgroundLayers.forEach((audio, id) => {
      if (!nextLayerIds.has(id)) {
        stopLayer(id, audio);
      }
    });
  } catch {
    // Background music is optional; missing files should not affect gameplay.
  }
}

export function pauseBackgroundMusic() {
  backgroundLayers.forEach((audio) => audio.pause());
}

export function stopBackgroundMusic() {
  backgroundLayers.forEach((audio, id) => stopLayer(id, audio));
  hasStartedMusic = false;
}

export function setMuted(value) {
  isMuted = Boolean(value);

  if (isMuted) {
    pauseBackgroundMusic();
    activeAudio.forEach((audio) => audio.pause());
    activeAudio.clear();
    return;
  }

  if (hasStartedMusic) {
    startBackgroundMusic(currentAudioLayers);
  }
}

export function getMuted() {
  return isMuted;
}

export function setVolume(name, volume) {
  VOLUMES[name] = volume;

  const backgroundLayer = backgroundLayers.get(name);
  if (backgroundLayer) {
    backgroundLayer.volume = volume;
  }

  if (name === 'backgroundMusic') {
    backgroundLayers.forEach((audio) => {
      audio.volume = volume;
    });
  }
}

export function cleanupSoundManager() {
  stopBackgroundMusic();
  activeAudio.forEach((audio) => audio.pause());
  activeAudio.clear();

  if (audioContext) {
    audioContext.close().catch(() => {});
    audioContext = null;
  }
}
