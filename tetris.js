/* =============================================
   TETRIS — tetris.js
   Pure JS + Canvas. No frameworks.
   ============================================= */
'use strict';

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const COLS        = 10;
const ROWS        = 20;
const CELL        = 30;
const PREVIEW_CELL = 24;
const SCORE_TABLE = [0, 100, 300, 500, 800];
const DAS_DELAY   = 170;
const DAS_REPEAT  = 50;
const CLEAR_ANIM_MS = 280;


function levelSpeed(lvl) {
  return Math.max(50, 800 - (lvl - 1) * 75);
}

// ─────────────────────────────────────────────
// TETROMINOES
// ─────────────────────────────────────────────
const TETROMINOES = {
  I: { matrix: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], colour: '#06b6d4' },
  O: { matrix: [[1,1],[1,1]],                              colour: '#eab308' },
  T: { matrix: [[0,1,0],[1,1,1],[0,0,0]],                  colour: '#a855f7' },
  L: { matrix: [[0,0,1],[1,1,1],[0,0,0]],                  colour: '#f97316' },
  J: { matrix: [[1,0,0],[1,1,1],[0,0,0]],                  colour: '#3b82f6' },
  S: { matrix: [[0,1,1],[1,1,0],[0,0,0]],                  colour: '#22c55e' },
  Z: { matrix: [[1,1,0],[0,1,1],[0,0,0]],                  colour: '#ef4444' },
};
const PIECE_KEYS = Object.keys(TETROMINOES);

// ─────────────────────────────────────────────
// MATRIX HELPERS
// ─────────────────────────────────────────────
function copyMatrix(m) { return m.map(r => [...r]); }

function rotateCW(matrix) {
  const rows = matrix.length, cols = matrix[0].length;
  const out = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      out[c][rows - 1 - r] = matrix[r][c];
  return out;
}

// ─────────────────────────────────────────────
// PIECE FACTORY
// ─────────────────────────────────────────────
function createPiece(key) {
  const def = TETROMINOES[key];
  return {
    key,
    matrix: copyMatrix(def.matrix),
    colour: def.colour,
    x: Math.floor((COLS - def.matrix[0].length) / 2),
    y: 0,
  };
}

// ─────────────────────────────────────────────
// 7-BAG RANDOMISER
// ─────────────────────────────────────────────
let bag = [];
function refillBag() {
  const keys = [...PIECE_KEYS];
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  bag.push(...keys);
}
function popPiece() {
  if (bag.length < 7) refillBag();
  return createPiece(bag.shift());
}

// ─────────────────────────────────────────────
// BOARD
// ─────────────────────────────────────────────
function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

// ─────────────────────────────────────────────
// COLLISION
// ─────────────────────────────────────────────
function collides(board, piece, px, py) {
  const m = piece.matrix;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const nx = px + c, ny = py + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

// ─────────────────────────────────────────────
// LOCK + CLEAR (ИСПРАВЛЕННАЯ ВЕРСИЯ)
// ─────────────────────────────────────────────
function lockPiece(board, piece) {
  const m = piece.matrix;
  for (let r = 0; r < m.length; r++)
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const ny = piece.y + r, nx = piece.x + c;
      if (ny >= 0) board[ny][nx] = piece.colour;
    }
  
  // Находим полные строки
  const fullRows = [];
  for (let i = 0; i < ROWS; i++) {
    if (board[i].every(cell => cell !== null)) {
      fullRows.push(i);
    }
  }
  return fullRows;
}

function clearRows(board, rows) {
  // Сортируем в порядке убывания
  const sorted = [...rows].sort((a, b) => b - a);
  
  // Удаляем строки
  sorted.forEach(row => {
    board.splice(row, 1);
  });
  
  // Добавляем новые пустые строки ВВЕРХ (в начало)
  for (let i = 0; i < rows.length; i++) {
    board.unshift(Array(COLS).fill(null));
  }
}

// Полностью замените функцию clearAllFullRows на эту:
function clearAllFullRows(now) {
  // Находим все полные строки
  const rowsToClear = [];
  for (let i = 0; i < ROWS; i++) {
    let isFull = true;
    for (let j = 0; j < COLS; j++) {
      if (S.board[i][j] === null) {
        isFull = false;
        break;
      }
    }
    if (isFull) {
      rowsToClear.push(i);
    }
  }
  
  if (rowsToClear.length === 0) {
    // Нет полных строк - спавним новую фигуру
    doSpawn();
    if (S.status === 'playing') {
      render();
      S.rafId = requestAnimationFrame(tick);
    }
    return;
  }
  
  // Удаляем строки и добавляем пустые сверху
  // ВАЖНО: удаляем с конца массива, чтобы не сбивать индексы
  for (let i = rowsToClear.length - 1; i >= 0; i--) {
    const rowIndex = rowsToClear[i];
    // Удаляем строку
    S.board.splice(rowIndex, 1);
    // Добавляем новую пустую строку В КОНЕЦ массива? НЕТ! В НАЧАЛО!
    // Но чтобы сохранить порядок, добавляем в начало
    S.board.unshift(Array(COLS).fill(null));
  }
  
  const n = rowsToClear.length;
  S.score += SCORE_TABLE[n] * S.level;
  S.lines += n;
  S.level = Math.floor(S.lines / 10) + 1;
  
  if (S.score > S.highscore) {
    S.highscore = S.score;
    localStorage.setItem('tetris_hs', S.highscore);
  }
  updateUI();
  
  // Проверяем снова на новые полные строки (каскад)
  clearAllFullRows(now);
}

// Добавьте эту новую функцию
function checkAndClearRows() {
  const rowsToClear = [];
  for (let i = 0; i < ROWS; i++) {
    if (S.board[i].every(cell => cell !== null)) {
      rowsToClear.push(i);
    }
  }
  
  if (rowsToClear.length > 0) {
    S.clearRows = rowsToClear;
    S.clearT0 = performance.now();
    S.status = 'animating';
    return true;
  }
  return false;
}

// Исправленная doSpawn
function doSpawn() {
  S.current = S.next;
  S.next = popPiece();
  S.canHold = true;
  
  if (collides(S.board, S.current, S.current.x, S.current.y)) {
    doGameOver();
    return;
  }
  
  // После спавна проверяем, не появились ли полные строки
  // (на случай, если при очистке что-то пошло не так)
  checkAndClearRows();
}

function doLock() {
  const cleared = lockPiece(S.board, S.current);
  S.current = null;

  if (cleared.length === 0) {
    doSpawn();
    return;
  }
  
  // Сохраняем строки для анимации
  S.clearRows = cleared;
  S.clearT0 = performance.now();
  S.status = 'animating';
}

// ─────────────────────────────────────────────
// GHOST
// ─────────────────────────────────────────────
function ghostY(board, piece) {
  let y = piece.y;
  while (!collides(board, piece, piece.x, y + 1)) y++;
  return y;
}

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────
const S = {
  board: createBoard(),
  current: null,
  next: null,
  held: null,
  canHold: true,
  score: 0,
  highscore: Number(localStorage.getItem('tetris_hs') || 0),
  level: 1,
  lines: 0,
  // 'idle' | 'playing' | 'paused' | 'animating' | 'gameover'
  status: 'idle',
  rafId: null,
  lastTime: 0,
  dropTimer: 0,
  clearRows: null,   // rows being animated
  clearT0: 0,        // animation start timestamp
};

// ─────────────────────────────────────────────
// CANVAS + DOM
// ─────────────────────────────────────────────
const canvas      = document.getElementById('gameCanvas');
const ctx         = canvas.getContext('2d');
const nextCanvas  = document.getElementById('nextCanvas');
const nextCtx     = nextCanvas.getContext('2d');
const holdCanvas  = document.getElementById('holdCanvas');
const holdCtx     = holdCanvas.getContext('2d');

const elScore      = document.getElementById('score');
const elHighscore  = document.getElementById('highscore');
const elLevel      = document.getElementById('level');
const elLines      = document.getElementById('lines');
const overlay      = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlaySub   = document.getElementById('overlaySub');
const overlayScore = document.getElementById('overlayScore');
const btnStart     = document.getElementById('btnStart');

// ─────────────────────────────────────────────
// UI
// ─────────────────────────────────────────────
function updateUI() {
  elScore.textContent     = S.score;
  elHighscore.textContent = S.highscore;
  elLevel.textContent     = S.level;
  elLines.textContent     = S.lines;
}

function showOverlay(title, sub, score) {
  overlayTitle.textContent = title;
  overlaySub.textContent   = sub;
  if (score != null) {
    overlayScore.textContent = 'СЧЁТ: ' + score;
    overlayScore.classList.remove('hidden');
  } else {
    overlayScore.classList.add('hidden');
  }
  overlay.classList.remove('hidden');
}

function hideOverlay() { overlay.classList.add('hidden'); }

// ─────────────────────────────────────────────
// DRAWING
// ─────────────────────────────────────────────
function drawCell(c, x, y, colour, size, alpha) {
  const px = x * size, py = y * size;
  const b  = Math.max(1, size * 0.06);
  c.save();
  if (alpha != null) c.globalAlpha = alpha;
  c.fillStyle = colour;
  c.fillRect(px + b, py + b, size - b * 2, size - b * 2);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(px + b, py + b, size - b * 2, b * 1.5);
  c.fillRect(px + b, py + b, b * 1.5, size - b * 2);
  c.fillStyle = 'rgba(0,0,0,0.32)';
  c.fillRect(px + b, py + size - b * 2.5, size - b * 2, b * 1.5);
  c.fillRect(px + size - b * 2.5, py + b, b * 1.5, size - b * 2);
  c.restore();
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath(); ctx.moveTo(c * CELL, 0); ctx.lineTo(c * CELL, ROWS * CELL); ctx.stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(COLS * CELL, r * CELL); ctx.stroke();
  }
}

function drawBoard(flashAlpha) {
  for (let r = 0; r < ROWS; r++) {
    // Проверяем, находится ли эта строка в анимации очистки
    const isClearingRow = S.clearRows && S.clearRows.includes(r);
    const alpha = isClearingRow ? flashAlpha : 1;
    
    for (let c = 0; c < COLS; c++) {
      const colour = S.board[r][c];
      if (!colour) continue;
      drawCell(ctx, c, r, colour, CELL, alpha);
    }
  }
}

function drawGhost() {
  if (!S.current) return;
  const gy = ghostY(S.board, S.current);
  const m  = S.current.matrix;
  for (let r = 0; r < m.length; r++)
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const nx = S.current.x + c, ny = gy + r;
      if (ny < 0 || ny >= ROWS) continue;
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = S.current.colour;
      ctx.fillRect(nx * CELL + 2, ny * CELL + 2, CELL - 4, CELL - 4);
      ctx.strokeStyle = S.current.colour;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(nx * CELL + 2, ny * CELL + 2, CELL - 4, CELL - 4);
      ctx.restore();
    }
}

function drawCurrent() {
  if (!S.current) return;
  const m = S.current.matrix;
  for (let r = 0; r < m.length; r++)
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const ny = S.current.y + r;
      if (ny < 0) continue;
      drawCell(ctx, S.current.x + c, ny, S.current.colour, CELL);
    }
}

function drawPreview(pCtx, piece, w, h) {
  pCtx.clearRect(0, 0, w, h);
  if (!piece) return;
  const mW = piece.matrix[0].length, mH = piece.matrix.length;
  const ox = Math.floor((w / PREVIEW_CELL - mW) / 2);
  const oy = Math.floor((h / PREVIEW_CELL - mH) / 2);
  for (let r = 0; r < mH; r++)
    for (let c = 0; c < mW; c++)
      if (piece.matrix[r][c])
        drawCell(pCtx, ox + c, oy + r, piece.colour, PREVIEW_CELL);
}

function render(flashAlpha) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawBoard(flashAlpha ?? 1);
  if (S.status === 'playing' || S.status === 'animating') {
    drawGhost();
    drawCurrent();
  }
  drawPreview(nextCtx, S.next, nextCanvas.width, nextCanvas.height);
  drawPreview(holdCtx, S.held, holdCanvas.width, holdCanvas.height);
}

// ─────────────────────────────────────────────
// GAME LOOP  (single rAF, drives everything)
// ─────────────────────────────────────────────
function startLoop() {
  if (S.rafId) return; // already running
  S.lastTime = performance.now();
  S.rafId = requestAnimationFrame(tick);
}

function stopLoop() {
  if (S.rafId) { cancelAnimationFrame(S.rafId); S.rafId = null; }
}

function tick(now) {
  S.rafId = null;

  // ── Animating cleared rows ──
  // ── Animating cleared rows ──
// ── Animating cleared rows ──
// И обновите tick (только блок анимации):
if (S.status === 'animating') {
  const t = (now - S.clearT0) / CLEAR_ANIM_MS;
  const alpha = 0.3 + 0.7 * Math.sin(Math.min(t, 1) * Math.PI * 3);
  render(alpha);

  if (t < 1) {
    S.rafId = requestAnimationFrame(tick);
  } else {
    // Очищаем строки
    const rowsToClear = [...S.clearRows];
    S.clearRows = null;
    
    // Удаляем строки
    const sorted = rowsToClear.sort((a, b) => b - a);
    sorted.forEach(row => {
      S.board.splice(row, 1);
    });
    
    // Добавляем новые пустые строки в начало
    for (let i = 0; i < rowsToClear.length; i++) {
      S.board.unshift(Array(COLS).fill(null));
    }
    
    // Начисляем очки
    const n = rowsToClear.length;
    S.score += SCORE_TABLE[n] * S.level;
    S.lines += n;
    S.level = Math.floor(S.lines / 10) + 1;
    
    if (S.score > S.highscore) {
      S.highscore = S.score;
      localStorage.setItem('tetris_hs', S.highscore);
    }
    updateUI();
    
    S.status = 'playing';
    S.dropTimer = 0;
    S.lastTime = now;
    
    doSpawn();
    if (S.status === 'playing') {
      render();
      S.rafId = requestAnimationFrame(tick);
    }
  }
  return;
}

  // ── Normal playing tick ──
  if (S.status !== 'playing') return;

  const delta = now - S.lastTime;
  S.lastTime = now;
  S.dropTimer += delta;

  if (S.dropTimer >= levelSpeed(S.level)) {
    S.dropTimer = 0;
    if (!tryMove(0, 1)) {
      doLock();
    }
  }

  render();
  updateUI();

  if (S.status === 'playing' || S.status === 'animating') {
    S.rafId = requestAnimationFrame(tick);
  }
}

// ─────────────────────────────────────────────
// PIECE ACTIONS
// ─────────────────────────────────────────────
function tryMove(dx, dy) {
  if (!S.current) return false;
  if (!collides(S.board, S.current, S.current.x + dx, S.current.y + dy)) {
    S.current.x += dx;
    S.current.y += dy;
    return true;
  }
  return false;
}

function tryRotate() {
  if (!S.current) return;
  const rotated = { ...S.current, matrix: rotateCW(S.current.matrix) };
  for (const kick of [0, -1, 1, -2, 2]) {
    if (!collides(S.board, rotated, rotated.x + kick, rotated.y)) {
      S.current.matrix = rotated.matrix;
      S.current.x += kick;
      return;
    }
  }
}

function doLock() {
  const cleared = lockPiece(S.board, S.current);
  S.current = null;

  if (cleared.length === 0) {
    doSpawn();
    return;
  }
  // Start animation
  S.clearRows = cleared;
  S.clearT0   = performance.now();
  S.status    = 'animating';
}

function doSpawn() {
  S.current = S.next;
  S.next    = popPiece();
  S.canHold = true;
  if (collides(S.board, S.current, S.current.x, S.current.y)) {
    doGameOver();
  }
}

function hardDrop() {
  if (!S.current) return;
  const gy = ghostY(S.board, S.current);
  S.score += (gy - S.current.y) * 2;
  S.current.y = gy;
  doLock();
}

function softDrop() {
  if (!tryMove(0, 1)) doLock();
  else S.score += 1;
}

function holdPiece() {
  if (!S.canHold || !S.current) return;
  S.canHold = false;
  const cur = S.current;
  if (S.held) {
    S.current = createPiece(S.held.key);
    S.held    = createPiece(cur.key);
  } else {
    S.held    = createPiece(cur.key);
    S.current = S.next;
    S.next    = popPiece();
  }
  S.held.matrix = copyMatrix(TETROMINOES[S.held.key].matrix);
}

// ─────────────────────────────────────────────
// GAME FLOW
// ─────────────────────────────────────────────
function startGame() {
  stopLoop();
  bag = [];
  refillBag(); refillBag();
  Object.assign(S, {
    board:    createBoard(),
    current:  null,
    next:     popPiece(),
    held:     null,
    canHold:  true,
    score:    0,
    lines:    0,
    level:    1,
    status:   'playing',
    dropTimer: 0,
    clearRows: null,
  });
  hideOverlay();
  updateUI();
  doSpawn();
  if (S.status === 'playing') {
    render();
    startLoop();
  }
}

function togglePause() {
  if (S.status === 'playing') {
    S.status = 'paused';
    stopLoop();
    showOverlay('ПАУЗА', 'Нажмите P / Esc для продолжения', null);
    btnStart.textContent = 'ПРОДОЛЖИТЬ';
  } else if (S.status === 'paused') {
    S.status = 'playing';
    hideOverlay();
    btnStart.textContent = 'НАЧАТЬ';
    startLoop();
  }
}

function doGameOver() {
  S.status = 'gameover';
  if (S.score > S.highscore) {
    S.highscore = S.score;
    localStorage.setItem('tetris_hs', S.highscore);
  }
  updateUI();
  render();
  showOverlay('GAME OVER', 'Поле заполнено', S.score);
  btnStart.textContent = 'НАЧАТЬ ЗАНОВО';
}

// ─────────────────────────────────────────────
// INPUT — keyboard with DAS
// ─────────────────────────────────────────────
const das = {
  left:  { held: false, timer: null },
  right: { held: false, timer: null },
};

function startDAS(dir) {
  const d = das[dir];
  if (d.held) return;
  d.held = true;
  const dx = dir === 'left' ? -1 : 1;
  tryMove(dx, 0);
  d.timer = setTimeout(function rep() {
    if (!d.held) return;
    tryMove(dx, 0);
    d.timer = setTimeout(rep, DAS_REPEAT);
  }, DAS_DELAY);
}

function stopDAS(dir) {
  das[dir].held = false;
  clearTimeout(das[dir].timer);
}

let softActive = false, softTimer = null;

function startSoft() {
  if (softActive) return;
  softActive = true;
  if (S.status === 'playing') softDrop();
  softTimer = setInterval(() => { if (S.status === 'playing') softDrop(); }, 50);
}

function stopSoft() {
  softActive = false;
  clearInterval(softTimer);
  softTimer = null;
}

document.addEventListener('keydown', e => {
  if (e.repeat) return;

  // Start / unpause from any overlay
  if (S.status === 'idle' || S.status === 'gameover') {
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      startGame();
    }
    return;
  }

  if (e.code === 'KeyP' || e.code === 'Escape') {
    e.preventDefault();
    togglePause();
    return;
  }

  if (S.status !== 'playing') return;

  switch (e.code) {
    case 'ArrowLeft':  e.preventDefault(); startDAS('left');  break;
    case 'ArrowRight': e.preventDefault(); startDAS('right'); break;
    case 'ArrowDown':  e.preventDefault(); startSoft();       break;
    case 'ArrowUp':
    case 'KeyX':       e.preventDefault(); tryRotate();       break;
    case 'Space':      e.preventDefault(); hardDrop();        break;
    case 'KeyC':       e.preventDefault(); holdPiece();       break;
  }
});

document.addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft')  stopDAS('left');
  if (e.code === 'ArrowRight') stopDAS('right');
  if (e.code === 'ArrowDown')  stopSoft();
});

btnStart.addEventListener('click', () => {
  if (S.status === 'idle' || S.status === 'gameover') startGame();
  else togglePause();
});

// ─────────────────────────────────────────────
// TOUCH
// ─────────────────────────────────────────────
(function setupTouch() {
  let sx = 0, sy = 0, lx = 0;
  const THRESH = 20;

  canvas.addEventListener('touchstart', e => {
    const t = e.touches[0];
    sx = lx = t.clientX; sy = t.clientY;
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchmove', e => {
    if (S.status !== 'playing') return;
    const t = e.touches[0];
    const dx = t.clientX - lx;
    if (Math.abs(dx) >= THRESH) { tryMove(dx > 0 ? 1 : -1, 0); lx = t.clientX; }
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchend', e => {
    if (S.status !== 'playing') return;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dy) > Math.abs(dx) && dy > 40) hardDrop();
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) tryRotate();
    e.preventDefault();
  }, { passive: false });
})();

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────
(function init() {
  refillBag(); refillBag();
  S.next = popPiece();
  updateUI();
  render();
  showOverlay('ТЕТРИС', 'Нажмите Enter или кнопку ниже', null);
  btnStart.textContent = 'НАЧАТЬ';
})();
