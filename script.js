(function () {
  "use strict";

  // Canvas and UI elements
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const bonusTimerEl = document.getElementById("bonusTimer");
  const overlayEl = document.getElementById("overlay");
  const restartBtn = document.getElementById("restartBtn");

  // Grid configuration
  const gridSize = 30; // number of cells on each axis (600/30 = 20px cell size)
  const cellSize = canvas.width / gridSize; // 20 px for 600x600

  // Game state
  let snake; // array of segments, head is first element
  let direction; // current movement direction vector {x, y}
  let nextDirection; // buffered direction to apply next tick
  let apple; // regular apple position {x, y}
  let bonusApple; // bonus apple position {x, y} or null
  let score;
  let eatenRegularCount; // counts how many regular apples eaten since start
  let gameOver;

  // Timers
  let tickIntervalMs = 120; // game speed
  let tickTimerId = null; // setInterval id for ticks

  // Bonus state
  let bonusActive = false;
  let bonusCountdown = 0; // 5..0 seconds
  let bonusCountdownIntervalId = null; // setInterval id for countdown seconds
  let bonusBlinkIntervalId = null; // setInterval id for blink
  let bonusVisible = true; // blink toggle

  // Scoring map for bonus
  const bonusScoreBySecond = {
    5: 20,
    4: 17,
    3: 13,
    2: 8,
    1: 4
  };

  // Input handling
  window.addEventListener("keydown", (e) => {
    const key = e.key;
    switch (key) {
      case "ArrowUp":
        queueDirection(0, -1);
        break;
      case "ArrowDown":
        queueDirection(0, 1);
        break;
      case "ArrowLeft":
        queueDirection(-1, 0);
        break;
      case "ArrowRight":
        queueDirection(1, 0);
        break;
      default:
        break;
    }
  });

  restartBtn.addEventListener("click", () => restartGame());

  function queueDirection(x, y) {
    // Prevent reversing directly
    if (direction && direction.x === -x && direction.y === -y) return;
    nextDirection = { x, y };
  }

  function restartGame() {
    clearAllTimers();

    snake = [
      { x: Math.floor(gridSize / 2), y: Math.floor(gridSize / 2) },
      { x: Math.floor(gridSize / 2) + 1, y: Math.floor(gridSize / 2) },
      { x: Math.floor(gridSize / 2) + 2, y: Math.floor(gridSize / 2) },
    ];
    direction = { x: -1, y: 0 };
    nextDirection = { x: -1, y: 0 };

    apple = randomFreeCell();
    bonusApple = null;

    score = 0;
    eatenRegularCount = 0;
    gameOver = false;

    bonusActive = false;
    bonusCountdown = 0;
    bonusVisible = true;

    updateScoreboard();
    hideOverlay();

    tickTimerId = setInterval(gameTick, tickIntervalMs);
  }

  function clearAllTimers() {
    if (tickTimerId !== null) clearInterval(tickTimerId);
    if (bonusCountdownIntervalId !== null) clearInterval(bonusCountdownIntervalId);
    if (bonusBlinkIntervalId !== null) clearInterval(bonusBlinkIntervalId);
    tickTimerId = null;
    bonusCountdownIntervalId = null;
    bonusBlinkIntervalId = null;
  }

  function showOverlay() {
    overlayEl.classList.remove("hidden");
  }

  function hideOverlay() {
    overlayEl.classList.add("hidden");
  }

  function updateScoreboard() {
    scoreEl.textContent = `ניקוד: ${score}`;
    if (bonusActive) {
      bonusTimerEl.hidden = false;
      bonusTimerEl.textContent = `בונוס: ${bonusCountdown}`;
    } else {
      bonusTimerEl.hidden = true;
    }
  }

  function gameTick() {
    if (gameOver) return;

    // Apply next direction if any
    if (nextDirection) {
      direction = nextDirection;
      nextDirection = null;
    }

    // Compute next head position with wrap-around
    const head = snake[0];
    let newHead = {
      x: (head.x + direction.x + gridSize) % gridSize,
      y: (head.y + direction.y + gridSize) % gridSize,
    };

    // Predict eating
    const willEatRegular = !bonusActive && apple && newHead.x === apple.x && newHead.y === apple.y;
    const willEatBonus = bonusActive && bonusApple && newHead.x === bonusApple.x && newHead.y === bonusApple.y;

    // Add new head first
    snake.unshift(newHead);

    // Handle eating and growth
    let grew = false;
    if (willEatRegular) {
      score += 1;
      eatenRegularCount += 1;
      grew = true;
      if (eatenRegularCount % 5 === 0) {
        startBonusPhase();
      } else {
        apple = randomFreeCell();
      }
    } else if (willEatBonus) {
      const add = bonusScoreBySecond[bonusCountdown] || 0;
      score += add;
      stopBonusPhase();
      apple = randomFreeCell();
    }

    // If not grew, remove tail
    if (!grew) {
      snake.pop();
    }

    // Check self-collision AFTER tail movement so moving into old tail is allowed
    const h = snake[0];
    for (let i = 1; i < snake.length; i++) {
      const seg = snake[i];
      if (seg.x === h.x && seg.y === h.y) {
        endGame();
        return;
      }
    }

    updateScoreboard();
    draw();
  }

  function startBonusPhase() {
    bonusActive = true;
    // Remove regular apple while bonus is active
    apple = null;

    bonusApple = randomFreeCell();
    bonusCountdown = 5;
    bonusVisible = true;

    // Start countdown: every 1000ms reduce, when reaches 0 -> end bonus
    bonusCountdownIntervalId = setInterval(() => {
      bonusCountdown -= 1;
      if (bonusCountdown <= 0) {
        stopBonusPhase();
        // After bonus timeout, spawn a regular apple
        apple = randomFreeCell();
      }
      updateScoreboard();
    }, 1000);

    // Blink the bonus apple ~4 times per second
    bonusBlinkIntervalId = setInterval(() => {
      bonusVisible = !bonusVisible;
    }, 250);

    updateScoreboard();
  }

  function stopBonusPhase() {
    bonusActive = false;
    bonusApple = null;
    bonusVisible = true;
    if (bonusCountdownIntervalId !== null) {
      clearInterval(bonusCountdownIntervalId);
      bonusCountdownIntervalId = null;
    }
    if (bonusBlinkIntervalId !== null) {
      clearInterval(bonusBlinkIntervalId);
      bonusBlinkIntervalId = null;
    }
    bonusCountdown = 0;
    updateScoreboard();
  }

  function endGame() {
    gameOver = true;
    clearAllTimers();
    draw();
    showOverlay();
  }

  function randomFreeCell() {
    const occupied = new Set(
      snake.map((s) => `${s.x},${s.y}`)
    );
    if (bonusActive && bonusApple) {
      occupied.add(`${bonusApple.x},${bonusApple.y}`);
    }

    // If almost full, fall back with a loop bound
    const maxAttempts = gridSize * gridSize;
    for (let i = 0; i < maxAttempts; i++) {
      const x = Math.floor(Math.random() * gridSize);
      const y = Math.floor(Math.random() * gridSize);
      const key = `${x},${y}`;
      if (!occupied.has(key)) {
        return { x, y };
      }
    }
    // In worst case, scan deterministically
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const key = `${x},${y}`;
        if (!occupied.has(key)) return { x, y };
      }
    }
    // Should not reach here
    return { x: 0, y: 0 };
  }

  function draw() {
    // Clear board
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw subtle grid
    drawGrid();

    // Draw snake
    drawSnake();

    // Draw apples
    if (!bonusActive && apple) {
      drawApple(apple.x, apple.y, false);
    }
    if (bonusActive && bonusApple && bonusVisible) {
      drawApple(bonusApple.x, bonusApple.y, true);
    }

    if (gameOver) {
      drawGameOverOverlayText();
    }
  }

  function drawGrid() {
    const gridColor = "rgba(255,255,255,0.06)";
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (let i = 1; i < gridSize; i++) {
      const p = Math.floor(i * cellSize) + 0.5;
      // vertical
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, canvas.height);
      ctx.stroke();
      // horizontal
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(canvas.width, p);
      ctx.stroke();
    }
  }

  function drawSnake() {
    for (let i = 0; i < snake.length; i++) {
      const seg = snake[i];
      const x = seg.x * cellSize;
      const y = seg.y * cellSize;
      const radius = 6;

      // Body color gradient
      const t = i / Math.max(1, snake.length - 1);
      const col = lerpColor([88, 101, 242], [78, 154, 241], t);
      ctx.fillStyle = `rgb(${col[0]}, ${col[1]}, ${col[2]})`;

      roundRect(ctx, x + 2, y + 2, cellSize - 4, cellSize - 4, radius, true, false);

      // Eyes for head
      if (i === 0) {
        ctx.fillStyle = "#0b0e1f";
        const eyeOffsetX = direction.x === 1 ? 5 : direction.x === -1 ? -5 : 0;
        const eyeOffsetY = direction.y === 1 ? 5 : direction.y === -1 ? -5 : 0;
        ctx.beginPath();
        ctx.arc(x + cellSize / 2 + eyeOffsetX * 0.5 - 4, y + cellSize / 2 + eyeOffsetY * 0.5 - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + cellSize / 2 + eyeOffsetX * 0.5 + 4, y + cellSize / 2 + eyeOffsetY * 0.5 - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawApple(xCell, yCell, isBonus) {
    const x = xCell * cellSize + cellSize / 2;
    const y = yCell * cellSize + cellSize / 2;
    const radius = cellSize * 0.32;

    const gradient = ctx.createRadialGradient(x - 3, y - 3, 2, x, y, radius + 6);
    if (isBonus) {
      gradient.addColorStop(0, "#ffe082");
      gradient.addColorStop(1, "#ff9800");
    } else {
      gradient.addColorStop(0, "#ff8a80");
      gradient.addColorStop(1, "#e53935");
    }

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Leaf
    ctx.fillStyle = isBonus ? "#fff59d" : "#66bb6a";
    ctx.beginPath();
    ctx.ellipse(x + 6, y - radius + 2, 6, 10, Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();

    // Small shine
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath();
    ctx.arc(x - radius / 2, y - radius / 2, radius / 5, 0, Math.PI * 2);
    ctx.fill();

    if (isBonus) {
      // outline to emphasize bonus
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, radius + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawGameOverOverlayText() {
    // Optional: could draw additional effects on canvas if desired
  }

  // Utility drawing helpers
  function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
    if (typeof radius === "number") {
      radius = { tl: radius, tr: radius, br: radius, bl: radius };
    } else {
      radius = { tl: 0, tr: 0, br: 0, bl: 0, ...radius };
    }
    ctx.beginPath();
    ctx.moveTo(x + radius.tl, y);
    ctx.lineTo(x + width - radius.tr, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius.tr);
    ctx.lineTo(x + width, y + height - radius.br);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius.br, y + height);
    ctx.lineTo(x + radius.bl, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius.bl);
    ctx.lineTo(x, y + radius.tl);
    ctx.quadraticCurveTo(x, y, x + radius.tl, y);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function lerpColor(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t),
    ];
  }

  // Start game on load
  restartGame();
})();