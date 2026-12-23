import { CONFIG } from './config.js';
import { Game } from './game.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

canvas.width = CONFIG.WIDTH;
canvas.height = CONFIG.HEIGHT;

const game = new Game();

const input = {
  left: false,
  right: false,
  up: false,
  down: false,
};

const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
};

window.addEventListener('keydown', (e) => {
  const dir = KEY_MAP[e.code];
  if (dir) {
    e.preventDefault();
    input[dir] = true;
    return;
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    game.handleActionKey();
  }
});

window.addEventListener('keyup', (e) => {
  const dir = KEY_MAP[e.code];
  if (dir) {
    input[dir] = false;
  }
});

let lastTime = performance.now();

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, CONFIG.MAX_DT);
  lastTime = now;

  game.update(dt, input);
  game.render(ctx);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
