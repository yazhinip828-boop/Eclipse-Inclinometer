import { CONFIG } from './config.js';

const LEVELS = [
  {
    timeLimit: CONFIG.LEVEL.BASE_TIME,
    playerStart: { x: 80, y: 326 },
    obstacles: [
      { x: 240, y: 150, w: 36, h: 220 },
      { x: 460, y: 240, w: 180, h: 36 },
      { x: 700, y: 130, w: 36, h: 210 },
    ],
    hazards: [
      { x: 360, y: 430, w: 90, h: 48 },
      { x: 780, y: 420, w: 80, h: 80 },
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
    obstacles: [
      { x: 200, y: 90, w: 32, h: 340 },
      { x: 390, y: 210, w: 32, h: 340 },
      { x: 580, y: 90, w: 32, h: 340 },
      { x: 760, y: 210, w: 32, h: 340 },
    ],
    hazards: [
      { x: 270, y: 490, w: 90, h: 40 },
      { x: 640, y: 100, w: 90, h: 40 },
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
    this.state = 'title'; // 'title' | 'playing' | 'levelComplete' | 'gameOver'
    this.levelIndex = 0;
    this.score = 0;
    this.lives = CONFIG.PLAYER.MAX_LIVES;
    this.timeLeft = CONFIG.LEVEL.BASE_TIME;
    this.loadLevel(0);
  }

  loadLevel(index) {
    const def = LEVELS[index % LEVELS.length];
    this.levelIndex = index;
    this.timeLeft = def.timeLimit;
    this.player = {
      x: def.playerStart.x,
      y: def.playerStart.y,
      vx: 0,
      vy: 0,
      invulnTimer: 0,
    };
    this.obstacles = def.obstacles.map((o) => ({ ...o }));
    this.hazards = def.hazards.map((h) => ({ ...h }));
    this.creatures = def.creatures.map((c) => ({ ...c }));
    this.targets = def.targets.map((t) => ({ ...t, collected: false }));
  }

  startNewGame() {
    this.score = 0;
    this.lives = CONFIG.PLAYER.MAX_LIVES;
    this.loadLevel(0);
    this.state = 'playing';
  }

  nextLevel() {
    this.loadLevel(this.levelIndex + 1);
    this.state = 'playing';
  }

  handleActionKey() {
    if (this.state === 'title' || this.state === 'gameOver') {
      this.startNewGame();
    } else if (this.state === 'levelComplete') {
      this.nextLevel();
    }
  }

  update(dt, input) {
    if (this.state !== 'playing') return;

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.state = 'gameOver';
      return;
    }

    this.updatePlayer(dt, input);
    this.updateCreatures(dt);
    this.checkTargets();
    this.checkHazards();
  }

  updatePlayer(dt, input) {
    const p = this.player;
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
      // Smooth stopping via exponential damping, snapping to 0 below threshold
      const damping = Math.exp(-FRICTION * dt);
      p.vx *= damping;
      p.vy *= damping;
      if (Math.hypot(p.vx, p.vy) < STOP_THRESHOLD) {
        p.vx = 0;
        p.vy = 0;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep player inside arena bounds
    p.x = clamp(p.x, RADIUS, CONFIG.WIDTH - RADIUS);
    p.y = clamp(p.y, CONFIG.HUD_HEIGHT + RADIUS, CONFIG.HEIGHT - RADIUS);

    // Resolve collisions with solid obstacles
    for (const obs of this.obstacles) {
      resolveCircleRect(p, RADIUS, obs);
    }
  }

  updateCreatures(dt) {
    const r = CONFIG.CREATURE.RADIUS;
    for (const c of this.creatures) {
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

      for (const obs of this.obstacles) {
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

  checkTargets() {
    const hitDist = CONFIG.PLAYER.RADIUS + CONFIG.TARGET.RADIUS;
    let remaining = 0;

    for (const t of this.targets) {
      if (t.collected) continue;
      const dist = Math.hypot(this.player.x - t.x, this.player.y - t.y);
      if (dist <= hitDist) {
        t.collected = true;
        this.score += CONFIG.TARGET.POINTS;
      } else {
        remaining += 1;
      }
    }

    if (remaining === 0) {
      const timeBonus = Math.ceil(this.timeLeft) * CONFIG.LEVEL.TIME_BONUS_PER_SEC;
      this.score += timeBonus;
      this.state = 'levelComplete';
    }
  }

  checkHazards() {
    if (this.player.invulnTimer > 0) return;

    const pr = CONFIG.PLAYER.RADIUS;
    let hit = false;

    for (const h of this.hazards) {
      if (circleIntersectsRect(this.player.x, this.player.y, pr, h)) {
        hit = true;
        break;
      }
    }

    if (!hit) {
      const creatureHitDist = pr + CONFIG.CREATURE.RADIUS;
      for (const c of this.creatures) {
        if (Math.hypot(this.player.x - c.x, this.player.y - c.y) < creatureHitDist) {
          hit = true;
          break;
        }
      }
    }

    if (hit) {
      this.lives -= 1;
      if (this.lives <= 0) {
        this.state = 'gameOver';
      } else {
        this.player.invulnTimer = CONFIG.PLAYER.INVULN_TIME;
      }
    }
  }

  render(ctx) {
    ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Arena background
    ctx.fillStyle = '#161b22';
    ctx.fillRect(0, CONFIG.HUD_HEIGHT, CONFIG.WIDTH, CONFIG.HEIGHT - CONFIG.HUD_HEIGHT);

    // Hazards
    ctx.fillStyle = 'rgba(248, 81, 73, 0.35)';
    ctx.strokeStyle = '#f85149';
    ctx.lineWidth = 2;
    for (const h of this.hazards) {
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.strokeRect(h.x, h.y, h.w, h.h);
    }

    // Obstacles
    ctx.fillStyle = '#30363d';
    ctx.strokeStyle = '#6e7681';
    ctx.lineWidth = 2;
    for (const obs of this.obstacles) {
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    }

    // Targets
    for (const t of this.targets) {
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
    for (const c of this.creatures) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, CONFIG.CREATURE.RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = '#ff7b72';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffa198';
      ctx.stroke();
    }

    // Player
    const blink = this.player.invulnTimer > 0 && Math.floor(this.player.invulnTimer * 12) % 2 === 0;
    if (!blink) {
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, CONFIG.PLAYER.RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = '#58a6ff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#a5d6ff';
      ctx.stroke();
    }

    this.renderHud(ctx);
    if (this.state !== 'playing') {
      this.renderOverlay(ctx);
    }
  }

  renderHud(ctx) {
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HUD_HEIGHT);
    ctx.strokeStyle = '#30363d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.HUD_HEIGHT);
    ctx.lineTo(CONFIG.WIDTH, CONFIG.HUD_HEIGHT);
    ctx.stroke();

    const collected = this.targets.filter((t) => t.collected).length;
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'left';
    ctx.fillText(`Level ${this.levelIndex + 1}`, 20, CONFIG.HUD_HEIGHT / 2);
    ctx.fillText(`Score: ${this.score}`, 130, CONFIG.HUD_HEIGHT / 2);
    ctx.fillText(`Targets: ${collected}/${this.targets.length}`, 280, CONFIG.HUD_HEIGHT / 2);

    ctx.textAlign = 'right';
    ctx.fillText(`Lives: ${this.lives}`, CONFIG.WIDTH - 140, CONFIG.HUD_HEIGHT / 2);
    ctx.fillStyle = this.timeLeft <= 10 ? '#f85149' : '#e6edf3';
    ctx.fillText(`Time: ${Math.ceil(this.timeLeft)}s`, CONFIG.WIDTH - 20, CONFIG.HUD_HEIGHT / 2);
  }

  renderOverlay(ctx) {
    ctx.fillStyle = 'rgba(13, 17, 23, 0.78)';
    ctx.fillRect(0, CONFIG.HUD_HEIGHT, CONFIG.WIDTH, CONFIG.HEIGHT - CONFIG.HUD_HEIGHT);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = CONFIG.WIDTH / 2;
    const cy = (CONFIG.HEIGHT + CONFIG.HUD_HEIGHT) / 2;

    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 32px system-ui, sans-serif';

    if (this.state === 'title') {
      ctx.fillText('Phase 1: Arena Prototype', cx, cy - 36);
      ctx.font = '400 16px system-ui, sans-serif';
      ctx.fillStyle = '#8b949e';
      ctx.fillText('Move with WASD or Arrow Keys. Collect all gold targets. Avoid red hazards & creatures.', cx, cy + 4);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space to Start', cx, cy + 42);
    } else if (this.state === 'levelComplete') {
      ctx.fillText('Level Complete!', cx, cy - 30);
      ctx.font = '400 18px system-ui, sans-serif';
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(`Score: ${this.score}`, cx, cy + 8);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space for Next Level', cx, cy + 44);
    } else if (this.state === 'gameOver') {
      ctx.fillStyle = '#f85149';
      ctx.fillText('Game Over', cx, cy - 30);
      ctx.font = '400 18px system-ui, sans-serif';
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(`Final Score: ${this.score}`, cx, cy + 8);
      ctx.fillStyle = '#58a6ff';
      ctx.fillText('Press Enter or Space to Restart', cx, cy + 44);
    }
  }
}
