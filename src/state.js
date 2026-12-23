import { CONFIG } from './config.js';

export const GAME_MODES = {
  TITLE: 'title',
  READY: 'ready',
  PLAYING: 'playing',
  LEVEL_TRANSITION: 'levelTransition',
  VICTORY: 'victory',
  DEFEAT: 'defeat',
};

/**
 * Creates the central game state object holding all runtime data.
 */
export function createInitialState() {
  return {
    activeLevel: 0,
    totalLevels: 2,
    mode: GAME_MODES.TITLE,
    score: 0,
    highScore: 0,
    remainingTime: CONFIG.LEVEL.BASE_TIME,

    player: {
      x: 80,
      y: 326,
      vx: 0,
      vy: 0,
      radius: CONFIG.PLAYER.RADIUS,
      lives: CONFIG.PLAYER.MAX_LIVES,
      invulnTimer: 0,
      isMoving: false,
    },

    watcher: {
      x: 480,
      y: 120,
      vx: CONFIG.WATCHER.PATROL_SPEED,
      vy: 0,
      radius: CONFIG.WATCHER.RADIUS,
      state: 'patrol', // 'patrol' | 'alert' | 'cooldown'
      alertTimer: 0,
    },

    obstacles: [],
    targets: [],
    creatures: [],
    dynamicHazards: [],

    counters: {
      targetsCollected: 0,
      targetsTotal: 0,
      levelsCompleted: 0,
      hazardsHit: 0,
      elapsedPlayTime: 0,
    },
  };
}
