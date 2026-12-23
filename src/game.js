import { CONFIG } from './config.js';
import { createInitialState, GAME_MODES } from './state.js';

const LEVELS = [
  {
    timeLimit: CONFIG.LEVEL.BASE_TIME,
    playerStart: { x: 80, y: 326 },
    watcherStart: { x: 480, y: 120, vx: CONFIG.WATCHER.PATROL_SPEED, vy: 0 },
    obstacles: [
      { x: 240, y: 150, w: 36, h: 220 },
      { x: 460, y: 240, w: 180, h: 36 },
      { x: 700, y: 130, w: 36, h: 210 },
    ],
    dynamicHazards: [
      { x: 360, y: 430, w: 90, h: 48, vx: 65, vy: 0, active: true, phase: 0 },
      { x: 780, y: 420, w: 80, h: 80, vx: 0, vy: 0, active: true, phase: 0 },
    ],
    creatures: [
      { x: 360, y: 140, vx: 130, vy: 85 },
      { x: 600, y: 460, vx: -115, vy: -95 },
    ],
    targets: [
      { x: 160, y: 130 },
      { x: 380, y: 330 },
      { x: 560, y: 140 },
      { x: 840, y: 160 },
      { x: 840, y: 340 },
    ],
  },
  {
    timeLimit: 40,
    playerStart: { x: 70, y: 120 },
    watcherStart: { x: 490, y: 120, vx: 0, vy: CONFIG.WATCHER.PATROL_SPEED },
    obstacles: [
      { x: 200, y: 90, w: 32, h: 340 },
      { x: 390, y: 210, w: 32, h: 340 },
      { x: 580, y: 90, w: 32, h: 340 },
      { x: 760, y: 210, w: 32, h: 340 },
    ],
    dynamicHazards: [
      { x: 270, y: 490, w: 90, h: 40, vx: 0, vy: 0, active: true, phase: 0 },
      { x: 640, y: 100, w: 90, h: 40, vx: 0, vy: 0, active: true, phase: Math.PI },
    ],
    creatures: [
      { x: 300, y: 200, vx: 0, vy: 150 },
      { x: 490, y: 400, vx: 0, vy: -150 },
      { x: 680, y: 300, vx: 120, vy: 110 },
    ],
    targets: [
      { x: 120, y: 500 },
      { x: 300, y: 130 },
      { x: 490, y: 500 },
      { x: 680, y: 190 },
      { x: 880, y: 130 },
      { x: 880, y: 500 },
    ],
  },
];

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function circleIntersectsRect(cx, cy, r, rect) {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function resolveCircleRect(entity, radius, rect) {
  const closestX = clamp(entity.x, rect.x, rect.x + rect.w);
  const closestY = clamp(entity.y, rect.y, rect.y + rect.h);
  const dx = entity.x - closestX;
  const dy = entity.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) return false;

  const dist = Math.sqrt(distSq);
  if (dist > 0.0001) {
    const overlap = radius - dist;
    entity.x += (dx / dist) * overlap;
    entity.y += (dy / dist) * overlap;
  } else {
    entity.y = rect.y - radius;
  }
  return true;
}

export class Game {
  constructor() {
    this.state = createInitialState();
    this.state.totalLevels = LEVELS.length;
    this.loadLevel(0);
  }

  loadLevel(index) {
    const def = LEVELS[index % LEVELS.length];
    const s = this.state;

    s.activeLevel = index;
    s.remainingTime = def.timeLimit;

    s.player.x = def.playerStart.x;
    s.player.y = def.playerStart.y;
    s.player.vx = 0;
    s.player.vy = 0;
    s.player.invulnTimer = 0;
    s.player.isMoving = false;

    s.watcher.x = def.watcherStart.x;
    s.watcher.y = def.watcherStart.y;
    s.watcher.vx = def.watcherStart.vx;
    s.watcher.vy = def.watcherStart.vy;
    s.watcher.state = 'patrol';
    s.watcher.alertTimer = 0;

    s.obstacles = def.obstacles.map((o) => ({ ...o }));
    s.dynamicHazards = def.dynamicHazards.map((h) => ({ ...h }));
    s.creatures = def.creatures.map((c) => ({ ...c }));
    s.targets = def.targets.map((t) => ({ ...t, collected: false }));

    s.counters.targetsCollected = 0;
    s.counters.targetsTotal = s.targets.length;
  }

  transitionTo(mode) {
    this.state.mode = mode;
  }

  restart() {
    const prevHigh = this.state.highScore;
    this.state = createInitialState();
    this.state.totalLevels = LEVELS.length;
    this.state.highScore = prevHigh;
    this.loadLevel(0);
    this.transitionTo(GAME_MODES.READY);
  }

  handleActionKey() {
    const { mode, activeLevel } = this.state;
    if (mode === GAME_MODES.TITLE) {
      this.transitionTo(GAME_MODES.READY);
    } else if (mode === GAME_MODES.READY) {
      this.transitionTo(GAME_MODES.PLAYING);
    } else if (mode === GAME_MODES.LEVEL_TRANSITION) {
      this.loadLevel(activeLevel + 1);
      this.transitionTo(GAME_MODES.READY);
    } else if (mode === GAME_MODES.VICTORY || mode === GAME_MODES.DEFEAT) {
      this.restart();
    }
  }

  update(dt, input) {
    const s = this.state;
    if (s.mode !== GAME_MODES.PLAYING) return;

    s.counters.elapsedPlayTime += dt;
    s.remainingTime = Math.max(0, s.remainingTime - dt);
    if (s.remainingTime <= 0) {
      this.transitionTo(GAME_MODES.DEFEAT);
      return;
    }

    this.updatePlayer(dt, input);
    this.updateWatcher(dt);
    this.updateCreatures(dt);
    this.updateDynamicHazards(dt);
    this.checkTargets();
    this.checkHazards();
  }

  updatePlayer(dt, input) {
    const p = this.state.player;
    const { RADIUS, ACCEL, MAX_SPEED, FRICTION, STOP_THRESHOLD } = CONFIG.PLAYER;

    if (p.invulnTimer > 0) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    }

    let ix = 0;
    let iy = 0;
    if (input.left) ix -= 1;
    if (input.right) ix += 1;
    if (input.up) iy -= 1;
    if (input.down) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      p.vx += ix * ACCEL * dt;
      p.vy += iy * ACCEL * dt;

      const speed = Math.hypot(p.vx, p.vy);
      if (speed > MAX_SPEED) {
        p.vx = (p.vx / speed) * MAX_SPEED;
        p.vy = (p.vy / speed) * MAX_SPEED;
      }
    } else {
      const damping = Math.exp(-FRICTION * dt);
      p.vx *= damping;
      p.vy *= damping;
      if (Math.hypot(p.vx, p.vy) < STOP_THRESHOLD) {
        p.vx = 0;
        p.vy = 0;
      }
    }

    p.isMoving = p.vx !== 0 || p.vy !== 0;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.x = clamp(p.x, RADIUS, CONFIG.WIDTH - RADIUS);
    p.y = clamp(p.y, CONFIG.HUD_HEIGHT + RADIUS, CONFIG.HEIGHT - RADIUS);

    for (const obs of this.state.obstacles) {
      resolveCircleRect(p, RADIUS, obs);
    }
  }

  updateWatcher(dt) {
    const w = this.state.watcher;
    const p = this.state.player;
    const distToPlayer = Math.hypot(p.x - w.x, p.y - w.y);

    if (distToPlayer <= CONFIG.WATCHER.VISION_RANGE) {
      w.state = 'alert';
      w.alertTimer = CONFIG.WATCHER.ALERT_DURATION;
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const len = Math.hypot(dx, dy) || 1;
      w.vx = (dx / len) * CONFIG.WATCHER.ALERT_SPEED;
      w.vy = (dy / len) * CONFIG.WATCHER.ALERT_SPEED;
    } else if (w.state === 'alert') {
      w.alertTimer -= dt;
      if (w.alertTimer <= 0) {
        w.state = 'patrol';
        w.vx = CONFIG.WATCHER.PATROL_SPEED;
        w.vy = 0;
      }
    }

    w.x += w.vx * dt;
    w.y += w.vy * dt;

    const r = w.radius;
    if (w.x - r < 0) {
      w.x = r;
      w.vx = Math.abs(w.vx);
    } else if (w.x + r > CONFIG.WIDTH) {
      w.x = CONFIG.WIDTH - r;
      w.vx = -Math.abs(w.vx);
    }

    if (w.y - r < CONFIG.HUD_HEIGHT) {
      w.y = CONFIG.HUD_HEIGHT + r;
      w.vy = Math.abs(w.vy);
    } else if (w.y + r > CONFIG.HEIGHT) {
      w.y = CONFIG.HEIGHT - r;
      w.vy = -Math.abs(w.vy);
    }

    for (const obs of this.state.obstacles) {
      if (resolveCircleRect(w, r, obs)) {
        w.vx *= -1;
        w.vy *= -1;
      }
    }
  }

  updateCreatures(dt) {
    const r = CONFIG.CREATURE.RADIUS;
    for (const c of this.state.creatures) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      if (c.x - r < 0) {
        c.x = r;
        c.vx = Math.abs(c.vx);
      } else if (c.x + r > CONFIG.WIDTH) {
        c.x = CONFIG.WIDTH - r;
        c.vx = -Math.abs(c.vx);
      }

      if (c.y - r < CONFIG.HUD_HEIGHT) {
        c.y = CONFIG.HUD_HEIGHT + r;
        c.vy = Math.abs(c.vy);
      } else if (c.y + r > CONFIG.HEIGHT) {
        c.y = CONFIG.HEIGHT - r;
        c.vy = -Math.abs(c.vy);
      }

      for (const obs of this.state.obstacles) {
        const prevX = c.x - c.vx * dt;
        const prevY = c.y - c.vy * dt;
        if (resolveCircleRect(c, r, obs)) {
          if (Math.abs(c.x - prevX) < Math.abs(c.y - prevY)) {
            c.vy *= -1;
          } else {
            c.vx *= -1;
          }
        }
      }
    }
  }

  updateDynamicHazards(dt) {
    for (const h of this.state.dynamicHazards) {
      h.phase += dt * 2;
      h.x += h.vx * dt;
      h.y += h.vy * dt;

      if (h.x < 0 || h.x + h.w > CONFIG.WIDTH) {
        h.x = clamp(h.x, 0, CONFIG.WIDTH - h.w);
        h.vx *= -1;
      }
      if (h.y < CONFIG.HUD_HEIGHT || h.y + h.h > CONFIG.HEIGHT) {
        h.y = clamp(h.y, CONFIG.HUD_HEIGHT, CONFIG.HEIGHT - h.h);
        h.vy *= -1;
      }
    }
  }

  checkTargets() {
    const s = this.state;
    const hitDist = s.player.radius + CONFIG.TARGET.RADIUS;

    for (const t of s.targets) {
      if (t.collected) continue;
      if (Math.hypot(s.player.x - t.x, s.player.y - t.y) <= hitDist) {
        t.collected = true;
        s.counters.targetsCollected += 1;
        s.score += CONFIG.TARGET.POINTS;
        s.highScore = Math.max(s.highScore, s.score);
      }
    }

    if (s.counters.targetsCollected === s.counters.targetsTotal) {
      const timeBonus = Math.ceil(s.remainingTime) * CONFIG.LEVEL.TIME_BONUS_PER_SEC;
      s.score += timeBonus;
      s.highScore = Math.max(s.highScore, s.score);
      s.counters.levelsCompleted += 1;

      if (s.activeLevel + 1 >= s.totalLevels) {
        this.transitionTo(GAME_MODES.VICTORY);
      } else {
        this.transitionTo(GAME_MODES.LEVEL_TRANSITION);
      }
    }
  }

  checkHazards() {
    const s = this.state;
    const p = s.player;
    if (p.invulnTimer > 0) return;

    let hit = false;

    for (const h of s.dynamicHazards) {
      if (h.active && circleIntersectsRect(p.x, p.y, p.radius, h)) {
        hit = true;
        break;
      }
    }

    if (!hit) {
      for (const c of s.creatures) {
        if (Math.hypot(p.x - c.x, p.y - c.y) < p.radius + CONFIG.CREATURE.RADIUS) {
          hit = true;
          break;
        }
      }
    }

    if (!hit && Math.hypot(p.x - s.watcher.x, p.y - s.watcher.y) < p.radius + s.watcher.radius) {
      hit = true;
    }

    if (hit) {
      s.counters.hazardsHit += 1;
      p.lives -= 1;
      if (p.lives <= 0) {
        this.transitionTo(GAME_MODES.DEFEAT);
      } else {
        p.invulnTimer = CONFIG.PLAYER.INVULN_TIME;
      }
    }
  }

  render(ctx) {
    const s = this.state;
    ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Arena background
    ctx.fillStyle = '#161b22';
    ctx.fillRect(0, CONFIG.HUD_HEIGHT, CONFIG.WIDTH, CONFIG.HEIGHT - CONFIG.HUD_HEIGHT);

    // Dynamic hazards
    ctx.fillStyle = 'rgba(248, 81, 73, 0.35)';
    ctx.strokeStyle = '#f85149';
    ctx.lineWidth = 2;
    for (const h of s.dynamicHazards) {
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.strokeRect(h.x, h.y, h.w, h.h);
    }

    // Obstacles
    ctx.fillStyle = '#30363d';
    ctx.strokeStyle = '#6e7681';
    ctx.lineWidth = 2;
    for (const obs of s.obstacles) {
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    }

    // Targets
    for (const t of s.targets) {
      if (t.collected) continue;
      ctx.beginPath();
      ctx.arc(t.x, t.y, CONFIG.TARGET.RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = '#f2cc60';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#d29922';
      ctx.stroke();
    }

    // Creatures
    for (const c of s.creatures) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, CONFIG.CREATURE.RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = '#ff7b72';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffa198';
      ctx.stroke();
    }

    // Watcher
    const w = s.watcher;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.fillStyle = w.state === 'alert' ? '#f85149' : '#bc8cff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = w.state === 'alert' ? '#ffa198' : '#d2a8ff';
    ctx.stroke();

    // Player
    const blink = s.player.invulnTimer > 0 && Math.floor(s.player.invulnTimer * 12) % 2 === 0;
    if (!blink) {
      ctx.beginPath();
      ctx.arc(s.player.x, s.player.y, s.player.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#58a6ff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#a5d6ff';
      ctx.stroke();
    }

    this.renderHud(ctx);
    if (s.mode !== GAME_MODES.PLAYING) {
      this.renderOverlay(ctx);
    }
  }

  renderHud(ctx) {
    const s = this.state;
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HUD_HEIGHT);
    ctx.strokeStyle = '#30363d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.HUD_HEIGHT);
    ctx.lineTo(CONFIG.WIDTH, CONFIG.HUD_HEIGHT);
    ctx.stroke();

    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'left';
    ctx.fillText(`Level ${s.activeLevel + 1}/${s.totalLevels}`, 20, CONFIG.HUD_HEIGHT / 2);
    ctx.fillText(`Score: ${s.score}`, 140, CONFIG.HUD_HEIGHT / 2);
    ctx.fillText(`Targets: ${s.counters.targetsCollected}/${s.counters.targetsTotal}`, 280, CONFIG.HUD_HEIGHT / 2);

    ctx.textAlign = 'right';
    ctx.fillText(`Lives: ${s.player.lives}`, CONFIG.WIDTH - 140, CONFIG.HUD_HEIGHT / 2);
    ctx.fillStyle = s.remainingTime <= 10 ? '#f85149' : '#e6edf3';
    ctx.fillText(`Time: ${Math.ceil(s.remainingTime)}s`, CONFIG.WIDTH - 20, CONFIG.HUD_HEIGHT / 2);
  }

  renderOverlay(ctx) {
    const s = this.state;
    ctx.fillStyle = 'rgba(13, 17, 23, 0.78)';
    ctx.fillRect(0, CONFIG.HUD_HEIGHT, CONFIG.WIDTH, CONFIG.HEIGHT - CONFIG.HUD_HEIGHT);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = CONFIG.WIDTH / 2;
    const cy = (CONFIG.HEIGHT + CONFIG.HUD_HEIGHT) / 2;

    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 32px system-ui, sans-serif';

    if (s.mode === GAME_MODES.TITLE) {
      ctx.fillText('Phase 2: Arena Prototype', cx, cy - 36);
      ctx.font = '400 16px system-ui, sans-serif';
      ctx.fillStyle = '#8b949e';
      ctx.fillText('Move with WASD or Arrow Keys. Collect all gold targets. Avoid hazards, creatures, and the Watcher.', cx, cy + 4);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space to Continue', cx, cy + 42);
    } else if (s.mode === GAME_MODES.READY) {
      ctx.fillText(`Level ${s.activeLevel + 1} Ready`, cx, cy - 28);
      ctx.font = '400 16px system-ui, sans-serif';
      ctx.fillStyle = '#8b949e';
      ctx.fillText(`Targets: ${s.counters.targetsTotal}  •  Time Limit: ${s.remainingTime}s`, cx, cy + 8);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space to Begin', cx, cy + 42);
    } else if (s.mode === GAME_MODES.LEVEL_TRANSITION) {
      ctx.fillText('Level Complete!', cx, cy - 30);
      ctx.font = '400 18px system-ui, sans-serif';
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(`Score: ${s.score}`, cx, cy + 8);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space for Next Level', cx, cy + 44);
    } else if (s.mode === GAME_MODES.VICTORY) {
      ctx.fillStyle = '#3fb950';
      ctx.fillText('Victory!', cx, cy - 30);
      ctx.font = '400 18px system-ui, sans-serif';
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(`Final Score: ${s.score}  •  Best: ${s.highScore}`, cx, cy + 8);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space to Play Again', cx, cy + 44);
    } else if (s.mode === GAME_MODES.DEFEAT) {
      ctx.fillStyle = '#f85149';
      ctx.fillText('Defeat', cx, cy - 30);
      ctx.font = '400 18px system-ui, sans-serif';
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(`Final Score: ${s.score}  •  Best: ${s.highScore}`, cx, cy + 8);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space to Restart', cx, cy + 44);
    }
  }
}
