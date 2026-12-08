/* Bubble Shooter – vanilla JS, no dependencies */
(() => {
  'use strict';

  // ---------- Constants ----------
  const W = 480;
  const H = 720;
  const R = 20;                       // bubble radius
  const D = R * 2;                    // diameter
  const COLS = 12;                    // bubbles in a non-offset row
  const ROW_H = R * Math.sqrt(3);     // vertical distance between rows
  const SHOOTER_X = W / 2;
  const SHOOTER_Y = H - 50;
  const DEADLINE_Y = SHOOTER_Y - D - 10;
  const SPEED = 900;                  // px / second
  const MISSES_PER_DROP = 5;
  const PALETTE = ['#ff4d6d', '#ffd23f', '#3bceac', '#4d96ff', '#b46cff', '#ff8c42'];

  // ---------- DOM ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const bestEl = document.getElementById('best');
  const overlay = document.getElementById('overlay');
  const pauseBtn = document.getElementById('pauseBtn');
  const nameInput = document.getElementById('nameInput');
  const nickStatus = document.getElementById('nickStatus');
  const winText = document.getElementById('winText');
  const overText = document.getElementById('overText');
  const saveStatus = document.getElementById('saveStatus');
  const boardList = document.getElementById('boardList');
  const boardStatus = document.getElementById('boardStatus');

  // ---------- State ----------
  let grid = [];          // grid[row][col] = color index | null
  let parity = 0;         // flips when a row is pushed from the top
  let level = 1;
  let score = 0;
  let best = Number(localStorage.getItem('bubbles-best') || 0);
  let colorsInPlay = 4;
  let current = null;     // color index of loaded bubble
  let next = null;
  let shot = null;        // {x, y, vx, vy, color}
  let aim = -Math.PI / 2;
  let misses = 0;
  let effects = [];       // popping / falling bubbles
  let state = 'menu';     // menu | playing | paused | over | won

  bestEl.textContent = best;

  // ---------- Grid helpers ----------
  const isOffset = (row) => (row + parity) % 2 === 1;
  const colsIn = (row) => (isOffset(row) ? COLS - 1 : COLS);
  const cellX = (row, col) => R + col * D + (isOffset(row) ? R : 0);
  const cellY = (row) => R + row * ROW_H;

  function ensureRow(row) {
    while (grid.length <= row) grid.push(new Array(COLS).fill(null));
  }

  function get(row, col) {
    if (row < 0 || row >= grid.length || col < 0 || col >= colsIn(row)) return null;
    return grid[row][col];
  }

  function neighbors(row, col) {
    const o = isOffset(row);
    const list = [
      [row, col - 1], [row, col + 1],
      [row - 1, o ? col : col - 1], [row - 1, o ? col + 1 : col],
      [row + 1, o ? col : col - 1], [row + 1, o ? col + 1 : col],
    ];
    return list.filter(([r, c]) => r >= 0 && c >= 0 && c < colsIn(r));
  }

  function trimEmptyRows() {
    while (grid.length && grid[grid.length - 1].every((v) => v === null)) grid.pop();
  }

  function presentColors() {
    const set = new Set();
    for (const row of grid) for (const v of row) if (v !== null) set.add(v);
    return [...set];
  }

  function randomColor() {
    const present = presentColors();
    const pool = present.length ? present : [...Array(colorsInPlay).keys()];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // ---------- Level setup ----------
  function buildLevel() {
    grid = [];
    parity = 0;
    colorsInPlay = Math.min(3 + level, PALETTE.length);
    const rows = Math.min(4 + level, 10);
    for (let r = 0; r < rows; r++) {
      ensureRow(r);
      for (let c = 0; c < colsIn(r); c++) {
        // Small chance to copy the left neighbour so clusters form naturally.
        if (c > 0 && Math.random() < 0.35) grid[r][c] = grid[r][c - 1];
        else grid[r][c] = Math.floor(Math.random() * colorsInPlay);
      }
    }
    misses = 0;
    shot = null;
    effects = [];
    current = randomColor();
    next = randomColor();
    levelEl.textContent = level;
  }

  function pushRowFromTop() {
    parity ^= 1;
    const row = new Array(COLS).fill(null);
    grid.unshift(row);
    for (let c = 0; c < colsIn(0); c++) row[c] = randomColor();
    // Clear any cell that no longer exists in rows whose offset flipped.
    for (let r = 0; r < grid.length; r++) {
      for (let c = colsIn(r); c < COLS; c++) grid[r][c] = null;
    }
  }

  // ---------- Shooting ----------
  function fire() {
    if (state !== 'playing' || shot) return;
    shot = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx: Math.cos(aim) * SPEED,
      vy: Math.sin(aim) * SPEED,
      color: current,
    };
    current = next;
    next = randomColor();
  }

  function swap() {
    if (state !== 'playing' || shot) return;
    [current, next] = [next, current];
  }

  function collides(x, y) {
    if (y - R <= 0) return true;
    const approxRow = Math.round((y - R) / ROW_H);
    for (let r = approxRow - 1; r <= approxRow + 1; r++) {
      for (let c = 0; c < colsIn(r); c++) {
        if (get(r, c) === null) continue;
        const dx = cellX(r, c) - x;
        const dy = cellY(r) - y;
        if (dx * dx + dy * dy < (D * 0.88) ** 2) return true;
      }
    }
    return false;
  }

  function snap(x, y) {
    const approxRow = Math.max(0, Math.round((y - R) / ROW_H));
    let bestCell = null;
    let bestDist = Infinity;
    for (let r = Math.max(0, approxRow - 1); r <= approxRow + 1; r++) {
      for (let c = 0; c < colsIn(r); c++) {
        if (get(r, c) !== null) continue;
        // Must be attached to the ceiling or another bubble.
        const attached = r === 0 || neighbors(r, c).some(([nr, nc]) => get(nr, nc) !== null);
        if (!attached) continue;
        const dx = cellX(r, c) - x;
        const dy = cellY(r) - y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) { bestDist = d; bestCell = [r, c]; }
      }
    }
    return bestCell;
  }

  function land(x, y, color) {
    const cell = snap(x, y);
    if (!cell) return;
    const [row, col] = cell;
    ensureRow(row);
    grid[row][col] = color;

    // Find same-colour cluster.
    const cluster = flood(row, col, (r, c) => get(r, c) === color);
    if (cluster.length >= 3) {
      for (const [r, c] of cluster) {
        addEffect(r, c, 'pop');
        grid[r][c] = null;
      }
      const floating = findFloating();
      for (const [r, c] of floating) {
        addEffect(r, c, 'fall');
        grid[r][c] = null;
      }
      score += cluster.length * 10 + floating.length * 20 * (floating.length > 3 ? 2 : 1);
      misses = 0;
    } else {
      misses++;
      if (misses >= MISSES_PER_DROP) {
        misses = 0;
        pushRowFromTop();
      }
    }

    trimEmptyRows();
    updateScore();

    if (!grid.length) return win();
    if (reachedDeadline()) return gameOver();

    // Don't keep loaded colours that no longer exist on the board.
    const present = presentColors();
    if (!present.includes(current)) current = randomColor();
    if (!present.includes(next)) next = randomColor();
  }

  function flood(row, col, match) {
    const seen = new Set([`${row},${col}`]);
    const stack = [[row, col]];
    const out = [];
    while (stack.length) {
      const [r, c] = stack.pop();
      out.push([r, c]);
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!seen.has(key) && match(nr, nc)) { seen.add(key); stack.push([nr, nc]); }
      }
    }
    return out;
  }

  function findFloating() {
    const anchored = new Set();
    if (grid.length) {
      for (let c = 0; c < colsIn(0); c++) {
        if (get(0, c) === null || anchored.has(`0,${c}`)) continue;
        for (const [r, cc] of flood(0, c, (r2, c2) => get(r2, c2) !== null)) anchored.add(`${r},${cc}`);
      }
    }
    const out = [];
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < colsIn(r); c++) {
        if (get(r, c) !== null && !anchored.has(`${r},${c}`)) out.push([r, c]);
      }
    }
    return out;
  }

  function reachedDeadline() {
    for (let r = grid.length - 1; r >= 0; r--) {
      if (grid[r].some((v) => v !== null)) return cellY(r) + R > DEADLINE_Y;
    }
    return false;
  }

  // ---------- Effects ----------
  function addEffect(row, col, type) {
    effects.push({
      type,
      x: cellX(row, col),
      y: cellY(row),
      vx: (Math.random() - 0.5) * 160,
      vy: type === 'fall' ? -120 - Math.random() * 120 : 0,
      color: grid[row][col],
      t: 0,
    });
  }

  function updateEffects(dt) {
    for (const e of effects) {
      e.t += dt;
      if (e.type === 'fall') {
        e.vy += 1600 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
    }
    effects = effects.filter((e) => (e.type === 'pop' ? e.t < 0.25 : e.y < H + D));
  }

  // ---------- Game flow ----------
  function updateScore() {
    scoreEl.textContent = score;
    if (score > best) {
      best = score;
      bestEl.textContent = best;
      localStorage.setItem('bubbles-best', best);
    }
  }

  function showScreen(name) {
    for (const el of overlay.querySelectorAll('.screen')) {
      el.classList.toggle('active', el.id === `screen-${name}`);
    }
    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  function cleanNickname(raw) {
    return raw.replace(/\s+/g, ' ').trim().slice(0, 16);
  }

  function startGame() {
    const nick = cleanNickname(nameInput.value);
    if (!nick) {
      showScreen('menu');
      nickStatus.textContent = 'יש להזין כינוי לפני שמתחילים.';
      nameInput.focus();
      return;
    }
    nameInput.value = nick;
    localStorage.setItem('bubbles-nick', nick);
    level = 1;
    score = 0;
    updateScore();
    buildLevel();
    state = 'playing';
    hideOverlay();
  }

  function nextLevel() {
    level++;
    buildLevel();
    state = 'playing';
    hideOverlay();
  }

  function goToMenu() {
    state = 'menu';
    shot = null;
    buildLevel();
    showScreen('menu');
  }

  function win() {
    state = 'won';
    score += 100 * level;
    updateScore();
    winText.innerHTML = `ניקית את שלב ${level}.<br />ניקוד: ${score}`;
    showScreen('win');
  }

  async function gameOver() {
    state = 'over';
    overText.innerHTML = `הבועות הגיעו לקו.<br />ניקוד: ${score}`;
    showScreen('over');
    if (score <= 0) { saveStatus.textContent = ''; return; }
    saveStatus.textContent = 'שומר ללוח המובילים...';
    const lb = window.Leaderboard;
    if (!lb) { saveStatus.textContent = 'לוח המובילים לא זמין כרגע.'; return; }
    try {
      await lb.submit({ name: localStorage.getItem('bubbles-nick') || 'שחקן', score, level });
      saveStatus.textContent = 'התוצאה נשמרה בלוח המובילים ✔';
    } catch (err) {
      console.warn('Saving score failed:', err);
      saveStatus.textContent = lb.available === false
        ? 'לוח המובילים זמין רק בגרסה המפורסמת.'
        : 'לא הצלחנו לשמור את התוצאה.';
    }
  }

  async function showLeaderboard() {
    showScreen('board');
    boardList.innerHTML = '';
    boardStatus.textContent = 'טוען...';
    const lb = window.Leaderboard;
    try {
      if (!lb) throw new Error('Leaderboard module missing');
      const rows = await lb.top(10);
      for (const row of rows) {
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = row.name;          // textContent: never inject HTML
        const pts = document.createElement('span');
        pts.className = 'pts';
        pts.textContent = row.score;
        li.append(name, pts);
        boardList.append(li);
      }
      boardStatus.textContent = rows.length ? '' : 'עוד אין תוצאות. היו הראשונים!';
    } catch (err) {
      console.warn('Loading leaderboard failed:', err);
      boardStatus.textContent = lb && lb.available === false
        ? 'לוח המובילים זמין רק בגרסה המפורסמת.'
        : 'לא הצלחנו לטעון את לוח המובילים.';
    }
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      showScreen('pause');
    } else if (state === 'paused') {
      state = 'playing';
      hideOverlay();
    }
  }

  const actions = {
    start: startGame,
    next: nextLevel,
    resume: togglePause,
    menu: goToMenu,
    leaderboard: showLeaderboard,
  };
  overlay.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn) actions[btn.dataset.action]();
  });
  document.getElementById('nickForm').addEventListener('submit', (e) => {
    e.preventDefault();
    startGame();
  });
  pauseBtn.addEventListener('click', togglePause);

  // ---------- Input ----------
  function toCanvas(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * W,
      y: ((evt.clientY - rect.top) / rect.height) * H,
    };
  }

  function updateAim(p) {
    let a = Math.atan2(p.y - SHOOTER_Y, p.x - SHOOTER_X);
    if (a > 0) a = p.x < SHOOTER_X ? -Math.PI : 0; // pointer below shooter
    const min = -Math.PI + 0.12;
    const max = -0.12;
    aim = Math.max(min, Math.min(max, a));
  }

  function onNextBubble(p) {
    const nx = SHOOTER_X - 70;
    return Math.hypot(p.x - nx, p.y - SHOOTER_Y) < R + 8;
  }

  canvas.addEventListener('pointermove', (e) => updateAim(toCanvas(e)));
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    updateAim(toCanvas(e));
  });
  canvas.addEventListener('pointerup', (e) => {
    const p = toCanvas(e);
    if (onNextBubble(p)) return swap();
    updateAim(p);
    fire();
  });
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return; // typing a nickname
    if (e.code === 'Space') { e.preventDefault(); swap(); }
    if (e.code === 'Enter' || e.code === 'ArrowUp') fire();
    if (e.code === 'ArrowLeft') aim = Math.max(-Math.PI + 0.12, aim - 0.05);
    if (e.code === 'ArrowRight') aim = Math.min(-0.12, aim + 0.05);
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });

  // ---------- Update ----------
  function update(dt) {
    updateEffects(dt);
    if (state !== 'playing' || !shot) return;

    // Sub-step so fast bubbles never tunnel through others.
    const steps = Math.ceil((SPEED * dt) / (R / 2));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      shot.x += shot.vx * sdt;
      shot.y += shot.vy * sdt;
      if (shot.x < R) { shot.x = R; shot.vx = Math.abs(shot.vx); }
      if (shot.x > W - R) { shot.x = W - R; shot.vx = -Math.abs(shot.vx); }
      if (collides(shot.x, shot.y)) {
        const s = shot;
        shot = null;
        land(s.x, s.y, s.color);
        return;
      }
    }
  }

  // ---------- Render ----------
  function drawBubble(x, y, colorIdx, scale = 1, alpha = 1) {
    const r = R * scale - 1;
    if (r <= 0) return;
    const base = PALETTE[colorIdx];
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, base);
    g.addColorStop(1, shade(base, -0.35));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + v * amt)));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return `rgb(${r},${g},${b})`;
  }

  function drawAimGuide() {
    let x = SHOOTER_X;
    let y = SHOOTER_Y;
    let vx = Math.cos(aim);
    let vy = Math.sin(aim);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 60; i++) {
      x += vx * 14;
      y += vy * 14;
      if (x < R) { x = R; vx = -vx; }
      if (x > W - R) { x = W - R; vx = -vx; }
      if (y < 0 || collides(x, y)) break;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);

    // Deadline
    ctx.strokeStyle = 'rgba(255, 90, 120, 0.45)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(0, DEADLINE_Y);
    ctx.lineTo(W, DEADLINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Grid
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < colsIn(r); c++) {
        const v = grid[r][c];
        if (v !== null) drawBubble(cellX(r, c), cellY(r), v);
      }
    }

    // Effects
    for (const e of effects) {
      if (e.type === 'pop') drawBubble(e.x, e.y, e.color, 1 + e.t * 2, 1 - e.t / 0.25);
      else drawBubble(e.x, e.y, e.color);
    }

    if (state === 'playing' || state === 'paused') {
      if (!shot) drawAimGuide();

      // Shooter base
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(SHOOTER_X, SHOOTER_Y, R + 10, 0, Math.PI * 2);
      ctx.fill();

      if (!shot && current !== null) drawBubble(SHOOTER_X, SHOOTER_Y, current);
      if (shot) drawBubble(shot.x, shot.y, shot.color);

      // Next bubble
      if (next !== null) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('הבא', SHOOTER_X - 70, SHOOTER_Y + R + 16);
        drawBubble(SHOOTER_X - 70, SHOOTER_Y, next, 0.75);
      }

      // Misses until drop
      const left = MISSES_PER_DROP - misses;
      for (let i = 0; i < MISSES_PER_DROP; i++) {
        ctx.fillStyle = i < left ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.arc(SHOOTER_X + 60 + i * 12, SHOOTER_Y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ---------- Loop ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  nameInput.value = localStorage.getItem('bubbles-nick') || '';
  buildLevel(); // show a board behind the start menu
  showScreen('menu');
  requestAnimationFrame(loop);

  // Expose a tiny hook for automated testing.
  window.__bubbles = { get state() { return state; }, get score() { return score; }, get grid() { return grid; } };
})();
