class MagmaGame {
  constructor(canvas, hudElements, onGameEnd = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.hud = hudElements;
    this.onGameEnd = onGameEnd;

    this.logicalWidth = 960;
    this.logicalHeight = 540;

    this.isRunning = false;
    this.isPaused = false;
    this.currentLevel = 1;
    this.score = 0;
    this.timeRemaining = 60;
    this.shownHints = new Set();
    this.hintTimer = 0;
    this.hasRotatedPump = false;
    this.lastTime = 0;
    this.elapsed = 0;
    this.rafId = null;

    this.keys = new Set();
    this.selectedPumpIndex = 0;
    this.mouse = {
      x: this.logicalWidth / 2,
      y: this.logicalHeight / 2,
      isDown: false,
      activePumpIndex: -1
    };

    // Sample vessel state for initial rendering
    this.vessel = {
      x: this.logicalWidth / 2,
      y: this.logicalHeight / 2,
      radius: 22,
      vx: 0,
      vy: 0,
      speed: 240
    };

    // Environment layout data
    this.embers = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 43) % this.logicalWidth,
      y: (i * 29) % this.logicalHeight,
      r: 1.5 + (i % 3),
      speed: 18 + (i % 4) * 10
    }));

    this.screwPumps = [
      { x: 250, y: 365, length: 120, angle: -0.45, phase: 0, isRotating: false, parcels: [], spawnTimer: 0 },
      { x: 690, y: 350, length: 130, angle: -0.4, phase: 0, isRotating: false, parcels: [], spawnTimer: 0 }
    ];

    this.channelParcels = Array.from({ length: 14 }, (_, i) => ({
      x: 48 + i * 64,
      r: 4.5
    }));
    this.channelSpawnTimer = 0;

    this.cisterns = [
      { x: 160, y: 78, w: 120, h: 48, fill: 0.25 },
      { x: 680, y: 72, w: 130, h: 48, fill: 0.25 }
    ];

    this.cisternParcels = [];

    // Slowly cycling basalt vents (dormant -> warning -> active)
    this.basaltVents = [
      { x: 400, y: this.logicalHeight - 52, width: 36, timer: 0, state: "dormant" },
      { x: 560, y: this.logicalHeight - 52, width: 36, timer: 4.5, state: "dormant" }
    ];

    // Morning volcanic fog patches (semi-transparent, drifting)
    this.fogPatches = [
      { x: 180, y: 240, r: 170, speed: 12, phase: 0 },
      { x: 520, y: 310, r: 210, speed: 9, phase: 2.1 },
      { x: 840, y: 230, r: 180, speed: 14, phase: 4.2 }
    ];

    this.handleResize = this.handleResize.bind(this);
    this.loop = this.loop.bind(this);
  }

  init() {
    this.handleResize();
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (e.code === "Digit1") {
        this.selectedPumpIndex = 0;
      } else if (e.code === "Digit2" && this.screwPumps.length > 1) {
        this.selectedPumpIndex = 1;
      } else if (e.code === "Digit3" && this.screwPumps.length > 2) {
        this.selectedPumpIndex = 2;
      } else if (e.code === "KeyP" || e.code === "Escape") {
        if (this.isRunning) {
          this.togglePause();
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    const getCanvasCoords = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.logicalWidth,
        y: ((e.clientY - rect.top) / rect.height) * this.logicalHeight
      };
    };

    this.canvas.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      const pos = getCanvasCoords(e);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.isDown = true;
      this.mouse.activePumpIndex = this.findPumpAt(pos.x, pos.y);
    });

    window.addEventListener("mousemove", (e) => {
      if (!this.mouse.isDown) return;
      const pos = getCanvasCoords(e);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });

    window.addEventListener("mouseup", () => {
      this.mouse.isDown = false;
      this.mouse.activePumpIndex = -1;
    });

    this.render();
  }

  findPumpAt(x, y) {
    for (let i = 0; i < this.screwPumps.length; i++) {
      const p = this.screwPumps[i];
      const dx = x - p.x;
      const dy = y - p.y;
      if (Math.hypot(dx, dy) <= p.length * 0.55) {
        return i;
      }
    }
    return -1;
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
    this.score = 0;
    this.timeRemaining = level === 1 ? 60 : 90;
    this.elapsed = 0;
    this.isPaused = false;
    this.hasRotatedPump = false;
    this.shownHints.clear();
    this.hintTimer = 0;
    if (this.hud.hintBanner) this.hud.hintBanner.classList.add("hidden");

    if (level >= 2) {
      this.logicalWidth = 1120;
      this.logicalHeight = 630;
      this.cisterns = [
        { x: 150, y: 74, w: 130, h: 48, fill: 0.3 },
        { x: 495, y: 74, w: 130, h: 48, fill: 0.3 },
        { x: 840, y: 74, w: 130, h: 48, fill: 0.3 }
      ];
      this.screwPumps = [
        { x: 260, y: 410, length: 145, angle: -0.5, phase: 0, isRotating: false, parcels: [], spawnTimer: 0, targetCistern: 0 },
        { x: 560, y: 390, length: 140, angle: -0.45, phase: 0, isRotating: false, parcels: [], spawnTimer: 0, targetCistern: 1 },
        { x: 860, y: 410, length: 145, angle: -0.5, phase: 0, isRotating: false, parcels: [], spawnTimer: 0, targetCistern: 2 }
      ];
      this.basaltVents = [
        { x: 380, y: this.logicalHeight - 52, width: 38, timer: 0, state: "dormant" },
        { x: 560, y: this.logicalHeight - 52, width: 38, timer: 3.0, state: "dormant" },
        { x: 740, y: this.logicalHeight - 52, width: 38, timer: 6.0, state: "dormant" }
      ];
    } else {
      this.logicalWidth = 960;
      this.logicalHeight = 540;
      this.cisterns = [
        { x: 160, y: 78, w: 120, h: 48, fill: 0.25 },
        { x: 680, y: 72, w: 130, h: 48, fill: 0.25 }
      ];
      this.screwPumps = [
        { x: 250, y: 365, length: 120, angle: -0.45, phase: 0, isRotating: false, parcels: [], spawnTimer: 0, targetCistern: 0 },
        { x: 690, y: 350, length: 130, angle: -0.4, phase: 0, isRotating: false, parcels: [], spawnTimer: 0, targetCistern: 1 }
      ];
      this.basaltVents = [
        { x: 400, y: this.logicalHeight - 52, width: 36, timer: 0, state: "dormant" },
        { x: 560, y: this.logicalHeight - 52, width: 36, timer: 4.5, state: "dormant" }
      ];
    }

    this.handleResize();
    this.vessel.x = this.logicalWidth / 2;
    this.vessel.y = this.logicalHeight / 2;
    this.cisternParcels = [];

    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  stop() {
    this.isRunning = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  showHint(id, message) {
    if (this.shownHints.has(id) || !this.hud.hintBanner) return;
    this.shownHints.add(id);
    this.hud.hintBanner.textContent = message;
    this.hud.hintBanner.classList.remove("hidden");
    this.hintTimer = 4.5;
  }

  updateHints(dt) {
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0 && this.hud.hintBanner) {
        this.hud.hintBanner.classList.add("hidden");
      }
    }

    if (this.currentLevel >= 2) {
      if (this.elapsed > 2.5 && !this.hasRotatedPump) {
        this.showHint("l2_select", "Press 1 or 2 (or click a pump) to control Pump #1 and Pump #2 separately!");
      } else if (this.hasRotatedPump) {
        this.showHint("l2_lanes", "Left lane feeds the Left Target; right lane feeds the Right Target.");
      }
      if (this.basaltVents.some((v) => v.state === "warning")) {
        this.showHint("l2_vent", "Watch the 3 basalt vents—steer clear when the amber warning ring pulses!");
      }
      if (this.cisterns.some((c) => c.fill >= 1) && !this.cisterns.every((c) => c.fill >= 1)) {
        this.showHint("l2_one_full", "One cistern is full! Switch to the other pump to complete both targets.");
      }
      if (this.timeRemaining <= 25 && !this.cisterns.every((c) => c.fill >= 1)) {
        this.showHint("l2_hurry", "Less than 25 seconds left—focus on the remaining cistern!");
      }
      return;
    }

    if (this.elapsed > 3.5 && !this.hasRotatedPump) {
      this.showHint("rotate", "Tip: Hold Space/E near a screw-pump or click & hold on it to rotate clockwise!");
    } else if (this.hasRotatedPump) {
      this.showHint("climbing", "Great! Water parcels are climbing up the screw toward the upper cistern.");
    }

    if (this.basaltVents.some((v) => v.state === "warning")) {
      this.showHint("vent", "Heads up! A basalt vent is about to erupt—steer clear of the glowing amber ring.");
    }

    const avgFill = this.cisterns.reduce((s, c) => s + c.fill, 0) / this.cisterns.length;
    if (avgFill >= 0.5) {
      this.showHint("halfway", "Halfway there! Guide water into the glowing target ring below each cistern.");
    }

    if (this.timeRemaining <= 20 && avgFill < 1) {
      this.showHint("hurry", "Less than 20 seconds left! Focus on filling the remaining cistern.");
    }
  }
  saveProgress() {
    try {
      const data = {
        level: this.currentLevel,
        score: this.score,
        timeRemaining: Math.ceil(this.timeRemaining),
        cisternFills: this.cisterns.map((c) => Math.round(c.fill * 100))
      };
      localStorage.setItem("magmaArchimedesProgress", JSON.stringify(data));
    } catch {
      // Ignore storage errors in restricted environments
    }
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

    // Mouse steering when holding left button outside a screw-pump
    if (this.mouse.isDown && this.mouse.activePumpIndex === -1 && dx === 0 && dy === 0) {
      const mx = this.mouse.x - this.vessel.x;
      const my = this.mouse.y - this.vessel.y;
      const dist = Math.hypot(mx, my);
      if (dist > 6) {
        dx = mx / dist;
        dy = my / dist;
      }
    }

    this.vessel.x += dx * this.vessel.speed * dt;
    this.vessel.y += dy * this.vessel.speed * dt;

    // Rotate selected/clicked screw-pump clockwise independently
    const keyRotate = this.keys.has("Space") || this.keys.has("KeyE");
    this.screwPumps.forEach((pump, index) => {
      const mouseRotate = this.mouse.isDown && this.mouse.activePumpIndex === index;
      const keySelected = keyRotate && this.selectedPumpIndex === index;
      if (mouseRotate) {
        this.selectedPumpIndex = index;
      }
      pump.isRotating = mouseRotate || keySelected;

      if (pump.isRotating) {
        this.hasRotatedPump = true;
        pump.phase += dt * 8; // Clockwise rotation
        pump.spawnTimer += dt;
        const pumpSpawnInterval = this.currentLevel >= 2 ? 0.22 : 0.28;
        if (pump.spawnTimer >= pumpSpawnInterval) {
          pump.spawnTimer = 0;
          pump.parcels.push({ t: 0, r: 5.5 });
        }
      }

      // Move water parcels smoothly upward through the screw-pump
      const targetIdx = pump.targetCistern !== undefined ? pump.targetCistern : index;
      const cistern = this.cisterns[targetIdx];
      for (let i = pump.parcels.length - 1; i >= 0; i--) {
        const parcel = pump.parcels[i];
        if (pump.isRotating) {
          parcel.t += dt * 0.45;
        }
        if (parcel.t >= 1) {
          pump.parcels.splice(i, 1);
          // Launch parcel from pump outlet toward the cistern's target area
          const cosA = Math.cos(pump.angle);
          const sinA = Math.sin(pump.angle);
          const tipOffset = pump.length / 2 - 8;
          const startX = pump.x + tipOffset * cosA;
          const startY = pump.y + tipOffset * sinA;
          if (cistern) {
            this.cisternParcels.push({
              x: startX,
              y: startY,
              r: parcel.r,
              cisternIndex: targetIdx
            });
          }
        }
      }
    });

    // Move parcels into the cistern target area with solid-object collision handling
    const minTubeY = 58;
    const maxTubeY = this.logicalHeight - 58;
    for (let i = this.cisternParcels.length - 1; i >= 0; i--) {
      const cp = this.cisternParcels[i];
      const cistern = this.cisterns[cp.cisternIndex];
      if (!cistern) {
        this.cisternParcels.splice(i, 1);
        continue;
      }

      const targetX = cistern.x + cistern.w / 2;
      const targetY = cistern.y + cistern.h + 6;
      const dx = targetX - cp.x;
      const dy = targetY - cp.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 10 + cp.r) {
        this.cisternParcels.splice(i, 1);
        const wasFull = cistern.fill >= 1;
        const fillGain = this.currentLevel >= 2 ? 0.06 : 0.05;
        cistern.fill = Math.min(1, cistern.fill + fillGain);
        this.score += 100;
        if (!wasFull && cistern.fill >= 1) {
          this.score += 250; // Cistern completion bonus
        }
        this.saveProgress();
        continue;
      }

      const speed = 220;
      let vx = (dx / dist) * speed;
      let vy = (dy / dist) * speed;

      // Deflect smoothly around the player vessel so parcels never pass through or get stuck
      const vdx = cp.x - this.vessel.x;
      const vdy = cp.y - this.vessel.y;
      const vDist = Math.hypot(vdx, vdy);
      const minSep = this.vessel.radius + cp.r + 2;
      if (vDist > 0 && vDist < minSep) {
        const nx = vdx / vDist;
        const ny = vdy / vDist;
        cp.x = this.vessel.x + nx * minSep;
        cp.y = this.vessel.y + ny * minSep;
      }

      cp.x += vx * dt;
      cp.y += vy * dt;

      // Keep parcel inside basalt ceiling/floor bounds
      cp.x = Math.max(cp.r, Math.min(this.logicalWidth - cp.r, cp.x));
      cp.y = Math.max(minTubeY + cp.r, Math.min(maxTubeY - cp.r, cp.y));
    }

    // Keep vessel within playable lava tube bounds
    const r = this.vessel.radius;
    const minY = 64 + r;
    const maxY = this.logicalHeight - 64 - r;
    this.vessel.x = Math.max(r, Math.min(this.logicalWidth - r, this.vessel.x));
    this.vessel.y = Math.max(minY, Math.min(maxY, this.vessel.y));

    // Animate rising embers
    for (const ember of this.embers) {
      ember.y -= ember.speed * dt;
      if (ember.y < -10) {
        ember.y = this.logicalHeight + 10;
      }
    }

    // Continuous animated water parcels in the lower channel(s)
    const lanes = this.currentLevel >= 2
      ? [{ start: 44, end: this.logicalWidth / 2 - 44 }, { start: this.logicalWidth / 2 + 44, end: this.logicalWidth - 44 }]
      : [{ start: 44, end: this.logicalWidth - 44 }];

    this.channelSpawnTimer += dt;
    const channelInterval = this.currentLevel >= 2 ? 0.4 : 0.65;
    if (this.channelSpawnTimer >= channelInterval) {
      this.channelSpawnTimer = 0;
      for (const lane of lanes) {
        this.channelParcels.push({ x: lane.start, r: 4.5, maxEnd: lane.end });
      }
    }
    for (let i = this.channelParcels.length - 1; i >= 0; i--) {
      const cp = this.channelParcels[i];
      const limit = cp.maxEnd || (this.logicalWidth - 44);
      cp.x += 75 * dt;
      if (cp.x >= limit) {
        this.channelParcels.splice(i, 1);
      }
    }

    // Update slowly cycling basalt vents (slower cycle in Level 2 for fair reaction time)
    const cycleLen = this.currentLevel >= 2 ? 11.0 : 9.0;
    const dormantEnd = this.currentLevel >= 2 ? 5.5 : 4.0;
    const warningEnd = this.currentLevel >= 2 ? 8.5 : 6.5;
    for (const vent of this.basaltVents) {
      vent.timer = (vent.timer + dt) % cycleLen;
      if (vent.timer < dormantEnd) {
        vent.state = "dormant";
      } else if (vent.timer < warningEnd) {
        vent.state = "warning";
      } else {
        vent.state = "active";
        // Gentle upward thermal nudge if vessel is above active vent
        const inX = Math.abs(this.vessel.x - vent.x) < vent.width * 0.7 + this.vessel.radius;
        if (inX && this.vessel.y > 140) {
          this.vessel.y -= 110 * dt;
        }
      }
    }

    // Drift morning volcanic fog patches (moderate speed in Level 2)
    const fogSpeedMult = this.currentLevel >= 2 ? 1.35 : 1;
    for (const fog of this.fogPatches) {
      fog.x += fog.speed * fogSpeedMult * dt;
      if (fog.x - fog.r > this.logicalWidth) {
        fog.x = -fog.r;
      }
    }

    // Update contextual gameplay hints
    this.updateHints(dt);

    // Countdown timer
    if (this.timeRemaining > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    }

    // Check win/lose conditions
    const allFull = this.cisterns.every((c) => c.fill >= 1);
    if (allFull) {
      if (this.currentLevel >= 2) {
        this.score += 500 + Math.ceil(this.timeRemaining) * 10;
      }
      this.saveProgress();
      this.stop();
      if (this.onGameEnd) {
        this.onGameEnd({ won: true, level: this.currentLevel, score: this.score, timeRemaining: this.timeRemaining });
      }
      return;
    }
    if (this.timeRemaining <= 0) {
      this.stop();
      if (this.onGameEnd) {
        this.onGameEnd({ won: false, level: this.currentLevel, score: this.score, timeRemaining: 0 });
      }
      return;
    }

    // Update HUD (score, remaining time, target progress)
    if (this.hud.score) {
      this.hud.score.textContent = `${this.score}`;
    }
    if (this.hud.time) {
      this.hud.time.textContent = `${Math.ceil(this.timeRemaining)}s`;
    }
    if (this.hud.target && this.cisterns.length > 0) {
      if (this.currentLevel >= 2 && this.cisterns.length >= 3) {
        const l = Math.round(this.cisterns[0].fill * 100);
        const c = Math.round(this.cisterns[1].fill * 100);
        const r = Math.round(this.cisterns[2].fill * 100);
        this.hud.target.textContent = `L:${l}% C:${c}% R:${r}%`;
      } else {
        const avgFill = this.cisterns.reduce((sum, c) => sum + c.fill, 0) / this.cisterns.length;
        this.hud.target.textContent = `${Math.round(avgFill * 100)}%`;
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // 1. Glowing lava background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#14090c");
    bgGrad.addColorStop(0.55, "#2b0f0c");
    bgGrad.addColorStop(1, "#6b1d07");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Distant glowing lava veins
    ctx.save();
    ctx.strokeStyle = "rgba(255, 94, 0, 0.22)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(110, 0);
    ctx.quadraticCurveTo(150, 220, 120, h);
    ctx.moveTo(520, 0);
    ctx.quadraticCurveTo(490, 260, 540, h);
    ctx.moveTo(840, 0);
    ctx.quadraticCurveTo(810, 200, 860, h);
    ctx.stroke();
    ctx.restore();

    // Rising embers
    ctx.fillStyle = "rgba(255, 167, 38, 0.55)";
    for (const ember of this.embers) {
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, ember.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Basalt rock ceiling & floor + basalt vents
    this.renderBasaltRocks(ctx, w, h);
    for (const vent of this.basaltVents) {
      this.renderBasaltVent(ctx, vent);
    }

    // 3. Underground water channels
    this.renderWaterChannels(ctx, w, h);

    // 4. Upper cisterns & in-flight target parcels
    this.cisterns.forEach((cistern, index) => {
      const label = this.cisterns.length === 3
        ? ["LEFT TARGET", "CENTER TARGET", "RIGHT TARGET"][index]
        : index === 0 ? "LEFT TARGET" : "RIGHT TARGET";
      this.renderCistern(ctx, cistern, label);
    });
    for (const cp of this.cisternParcels) {
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, cp.r, 0, Math.PI * 2);
      ctx.fillStyle = "#4dd0e1";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#e0f7fa";
      ctx.stroke();
    }

    // 5. Archimedes screw-pumps
    this.screwPumps.forEach((pump, index) => {
      this.renderScrewPump(ctx, pump, index === this.selectedPumpIndex, index + 1);
    });

    // 5b. Morning volcanic fog (subtle, never hides targets or vessel)
    this.renderVolcanicFog(ctx);

    // 6. Player Archimedes vessel (high-contrast foreground)
    ctx.save();
    ctx.translate(this.vessel.x, this.vessel.y);
    ctx.shadowColor = "rgba(255, 183, 77, 0.7)";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, this.vessel.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ff9800";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff3e0";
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

  renderBasaltRocks(ctx, w, h) {
    // Ceiling basalt
    ctx.fillStyle = "#1b1719";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= w; x += 48) {
      const y = 44 + Math.sin(x * 0.04) * 14 + (x % 96 === 0 ? 8 : 0);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#3a2e32";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Floor basalt
    ctx.fillStyle = "#1b1719";
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 48) {
      const y = h - 46 - Math.cos(x * 0.035) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#4d2c24";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  renderBasaltVent(ctx, vent) {
    const { x, y, width, state } = vent;
    const halfW = width / 2;

    // Vent base
    ctx.fillStyle = "#2b2123";
    ctx.strokeStyle = state === "warning" ? "#ffb74d" : state === "active" ? "#ff5722" : "#4d383b";
    ctx.lineWidth = 2;
    ctx.fillRect(x - halfW, y - 6, width, 12);
    ctx.strokeRect(x - halfW, y - 6, width, 12);

    if (state === "warning") {
      // Clear pulsing warning indicator
      const pulse = 0.45 + 0.4 * Math.sin(this.elapsed * 10);
      ctx.fillStyle = `rgba(255, 183, 77, ${pulse})`;
      ctx.beginPath();
      ctx.arc(x, y - 16, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (state === "active") {
      // Gentle thermal plume
      const plumeGrad = ctx.createLinearGradient(x, y - 6, x, y - 180);
      plumeGrad.addColorStop(0, "rgba(255, 87, 34, 0.7)");
      plumeGrad.addColorStop(1, "rgba(255, 152, 0, 0)");
      ctx.fillStyle = plumeGrad;
      ctx.fillRect(x - halfW * 0.65, y - 180, width * 0.65, 174);
    }
  }

  renderWaterChannels(ctx, w, h) {
    const channelY = h - 84;
    const channelH = 26;

    const lanes = this.currentLevel >= 2
      ? [{ start: 40, end: w / 2 - 40 }, { start: w / 2 + 40, end: w - 40 }]
      : [{ start: 40, end: w - 40 }];

    for (const lane of lanes) {
      // Channel trough
      ctx.fillStyle = "rgba(18, 52, 68, 0.85)";
      ctx.fillRect(lane.start, channelY, lane.end - lane.start, channelH);

      // Animated water surface
      ctx.strokeStyle = "#4dd0e1";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = lane.start; x <= lane.end; x += 16) {
        const wave = Math.sin(x * 0.05 + this.elapsed * 3) * 3;
        if (x === lane.start) ctx.moveTo(x, channelY + 6 + wave);
        else ctx.lineTo(x, channelY + 6 + wave);
      }
      ctx.stroke();
    }

    // Animated water parcels flowing through the lower channel(s)
    for (const cp of this.channelParcels) {
      const waveY = channelY + 14 + Math.sin(cp.x * 0.05 + this.elapsed * 3) * 2.5;
      ctx.beginPath();
      ctx.arc(cp.x, waveY, cp.r, 0, Math.PI * 2);
      ctx.fillStyle = "#4dd0e1";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#e0f7fa";
      ctx.stroke();
    }
  }

  renderCistern(ctx, cistern, label = "TARGET") {
    const { x, y, w, h, fill } = cistern;
    const pct = Math.round(fill * 100);

    // Individual target label above cistern
    ctx.fillStyle = pct >= 100 ? "#4dd0e1" : "#ffe0b2";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${label}: ${pct}%`, x + w / 2, y - 8);

    // Stone/bronze basin
    ctx.fillStyle = "#2b2326";
    ctx.strokeStyle = pct >= 100 ? "#4dd0e1" : "#d49b54";
    ctx.lineWidth = 2.5;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    // Water level inside cistern
    const waterH = (h - 8) * fill;
    ctx.fillStyle = "rgba(38, 198, 218, 0.82)";
    ctx.fillRect(x + 4, y + h - 4 - waterH, w - 8, waterH);

    // Target fill line (100% mark)
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = "rgba(255, 224, 178, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 6);
    ctx.lineTo(x + w - 4, y + 6);
    ctx.stroke();
    ctx.restore();

    // Clearly visible target entry area at bottom center
    const targetX = x + w / 2;
    const targetY = y + h + 6;
    ctx.save();
    ctx.beginPath();
    ctx.arc(targetX, targetY, 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(77, 208, 225, 0.25)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#4dd0e1";
    ctx.stroke();
    ctx.restore();

    // Target completion percentage
    ctx.fillStyle = "#f5ebe0";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${pct}%`, x + w / 2, y + h / 2);
  }

  renderScrewPump(ctx, pump, isSelected = false, pumpNumber = 1) {
    ctx.save();
    ctx.translate(pump.x, pump.y);
    ctx.rotate(pump.angle);

    // Outer casing
    ctx.fillStyle = "rgba(42, 34, 36, 0.9)";
    ctx.strokeStyle = pump.isRotating ? "#4dd0e1" : isSelected ? "#ffb74d" : "#c98a4b";
    ctx.lineWidth = pump.isRotating || isSelected ? 3 : 2;
    ctx.fillRect(-pump.length / 2, -14, pump.length, 28);
    ctx.strokeRect(-pump.length / 2, -14, pump.length, 28);

    // Rotating Archimedes helix (clockwise)
    ctx.strokeStyle = pump.isRotating ? "#80deea" : "#ffd180";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const phase = pump.phase;
    for (let i = -pump.length / 2 + 6; i <= pump.length / 2 - 6; i += 4) {
      const y = Math.sin(i * 0.14 - phase) * 9;
      if (i === -pump.length / 2 + 6) ctx.moveTo(i, y);
      else ctx.lineTo(i, y);
    }
    ctx.stroke();

    // Water parcels moving upward through the screw-pump (clamped inside pump casing)
    const maxRadialOffset = 14 - 2;
    for (const parcel of pump.parcels) {
      const clampedT = Math.max(0, Math.min(1, parcel.t));
      const px = -pump.length / 2 + 8 + clampedT * (pump.length - 16);
      const rawPy = Math.sin(clampedT * Math.PI * 6 - phase) * 5;
      const py = Math.max(-maxRadialOffset + parcel.r, Math.min(maxRadialOffset - parcel.r, rawPy));
      ctx.beginPath();
      ctx.arc(px, py, parcel.r, 0, Math.PI * 2);
      ctx.fillStyle = "#4dd0e1";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#e0f7fa";
      ctx.stroke();
    }

    ctx.restore();

    // Pump number badge (#1 / #2)
    ctx.fillStyle = isSelected ? "#ffb74d" : "#b09a94";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`#${pumpNumber}`, pump.x, pump.y + 34);
  }

  renderVolcanicFog(ctx) {
    for (const fog of this.fogPatches) {
      const alpha = 0.18 + 0.14 * (0.5 + 0.5 * Math.sin(this.elapsed * 0.6 + fog.phase));
      const grad = ctx.createRadialGradient(fog.x, fog.y, fog.r * 0.15, fog.x, fog.y, fog.r);
      grad.addColorStop(0, `rgba(215, 195, 185, ${alpha})`);
      grad.addColorStop(1, "rgba(215, 195, 185, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fog.x, fog.y, fog.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
