class MagmaGame {
  constructor(canvas, hudElements) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.hud = hudElements;

    this.logicalWidth = 960;
    this.logicalHeight = 540;

    this.isRunning = false;
    this.isPaused = false;
    this.currentLevel = 1;
    this.lastTime = 0;
    this.elapsed = 0;
    this.rafId = null;

    this.keys = new Set();

    // Sample vessel state for initial rendering
    this.vessel = {
      x: this.logicalWidth / 2,
      y: this.logicalHeight / 2,
      radius: 22,
      vx: 0,
      vy: 0,
      speed: 240
    };

    this.handleResize = this.handleResize.bind(this);
    this.loop = this.loop.bind(this);
  }

  init() {
    this.handleResize();
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (e.code === "KeyP" || e.code === "Escape") {
        if (this.isRunning) {
          this.togglePause();
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    this.render();
  }

  handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.logicalWidth * dpr;
    this.canvas.height = this.logicalHeight * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.isRunning) {
      this.render();
    }
  }

  start(level = this.currentLevel) {
    this.currentLevel = level;
    if (this.isRunning) return;
    this.isRunning = true;
    this.isPaused = false;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    if (!this.isPaused) {
      this.lastTime = performance.now();
    }
  }

  loop(timestamp) {
    if (!this.isRunning) return;

    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    if (!this.isPaused) {
      this.update(dt);
    }
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  }

  update(dt) {
    this.elapsed += dt;

    let dx = 0;
    let dy = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) dx -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) dx += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) dy -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) dy += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    this.vessel.x += dx * this.vessel.speed * dt;
    this.vessel.y += dy * this.vessel.speed * dt;

    // Keep vessel within canvas bounds
    const r = this.vessel.radius;
    this.vessel.x = Math.max(r, Math.min(this.logicalWidth - r, this.vessel.x));
    this.vessel.y = Math.max(r, Math.min(this.logicalHeight - r, this.vessel.y));

    // Update HUD
    if (this.hud.depth) {
      const depth = Math.round((this.vessel.y / this.logicalHeight) * 1000);
      this.hud.depth.textContent = `${depth} m`;
    }
    if (this.hud.heat) {
      const heat = Math.round((this.vessel.y / this.logicalHeight) * 100);
      this.hud.heat.textContent = `${heat}%`;
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // Volcanic background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#1c0e12");
    bgGrad.addColorStop(0.6, "#2d110e");
    bgGrad.addColorStop(1, "#5c1908");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle magma surface wave at the bottom
    ctx.fillStyle = "rgba(255, 87, 34, 0.28)";
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      const waveY = h - 48 + Math.sin(x * 0.02 + this.elapsed * 2) * 8;
      ctx.lineTo(x, waveY);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Render Archimedes vessel
    ctx.save();
    ctx.translate(this.vessel.x, this.vessel.y);
    ctx.beginPath();
    ctx.arc(0, 0, this.vessel.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ff9800";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffe0b2";
    ctx.stroke();
    ctx.restore();

    // Pause indicator
    if (this.isPaused) {
      ctx.fillStyle = "rgba(13, 9, 10, 0.6)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ff9800";
      ctx.font = "bold 36px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAUSED", w / 2, h / 2);
    }
  }
}
