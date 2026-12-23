/**
 * Screen dimensions, coordinate system, and core game rules.
 *
 * Coordinate system:
 * - Origin (0, 0) is at the top-left corner of the canvas.
 * - +X points right (0 to WIDTH).
 * - +Y points down (0 to HEIGHT).
 * - Playable arena sits below the HUD bar (HUD_HEIGHT to HEIGHT).
 */
export const CONFIG = {
  WIDTH: 960,
  HEIGHT: 600,
  HUD_HEIGHT: 52,
  MAX_DT: 0.05, // Clamp delta time to 50ms to prevent tunneling on tab switch

  PLAYER: {
    RADIUS: 16,
    ACCEL: 1800,     // px/s^2
    MAX_SPEED: 260,  // px/s
    FRICTION: 12,    // exponential damping when input stops
    STOP_THRESHOLD: 4, // snap velocity to 0 below this speed (px/s)
    MAX_LIVES: 3,
    INVULN_TIME: 1.2, // seconds of invulnerability after hitting a hazard
  },

  CREATURE: {
    RADIUS: 15,
    SPEED: 130, // px/s
  },

  WATCHER: {
    RADIUS: 18,
    PATROL_SPEED: 110,
    ALERT_SPEED: 175,
    VISION_RANGE: 190,
    ALERT_DURATION: 2.0,
  },

  TARGET: {
    RADIUS: 11,
    POINTS: 100,
  },

  LEVEL: {
    BASE_TIME: 45, // seconds
    TIME_BONUS_PER_SEC: 10,
  },
};
