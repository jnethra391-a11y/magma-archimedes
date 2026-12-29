document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const startOverlay = document.getElementById("start-overlay");
  const instructionsOverlay = document.getElementById("instructions-overlay");
  const levelOverlay = document.getElementById("level-overlay");
  const briefingOverlay = document.getElementById("briefing-overlay");
  const resultOverlay = document.getElementById("result-overlay");
  const celebrationLayer = document.getElementById("celebration-layer");
  const resultCard = document.getElementById("result-card");
  const resultTitle = document.getElementById("result-title");
  const resultSummary = document.getElementById("result-summary");

  const playBtn = document.getElementById("play-btn");
  const levelSelectBtn = document.getElementById("level-select-btn");
  const instructionsBtn = document.getElementById("instructions-btn");
  const instructionsBackBtn = document.getElementById("instructions-back-btn");
  const levelBackBtn = document.getElementById("level-back-btn");
  const briefingStartBtn = document.getElementById("briefing-start-btn");
  const briefingTitle = document.getElementById("briefing-title");
  const briefingList = document.getElementById("briefing-list");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const restartBtn = document.getElementById("restart-btn");
  const menuBtn = document.getElementById("menu-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const selectedLevelBadge = document.getElementById("selected-level-badge");
  const levelCards = document.querySelectorAll(".level-card");

  const hudElements = {
    score: document.getElementById("hud-score"),
    time: document.getElementById("hud-time"),
    target: document.getElementById("hud-target"),
    hintBanner: document.getElementById("hint-banner")
  };

  let selectedLevel = 1;

  function spawnCelebration() {
    celebrationLayer.innerHTML = "";
    const colors = ["#ff9800", "#ff5722", "#4dd0e1", "#ffd54f", "#80cbc4"];
    for (let i = 0; i < 28; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = `${(i * 3.6) % 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = `${(i % 7) * 0.25}s`;
      celebrationLayer.appendChild(piece);
    }
    for (let i = 0; i < 8; i++) {
      const balloon = document.createElement("div");
      balloon.className = "balloon";
      balloon.style.left = `${10 + i * 11}%`;
      balloon.style.backgroundColor = colors[i % colors.length];
      balloon.style.animationDelay = `${(i % 4) * 0.45}s`;
      celebrationLayer.appendChild(balloon);
    }
  }

  const game = new MagmaGame(canvas, hudElements, (result) => {
    resultCard.classList.remove("celebrate");
    celebrationLayer.innerHTML = "";
    if (result.won) {
      resultTitle.textContent = `LEVEL ${result.level} COMPLETED!`;
      resultSummary.textContent = `Score: ${result.score} • Time Left: ${Math.ceil(result.timeRemaining)}s`;
      nextLevelBtn.style.display = result.level < 2 ? "block" : "none";
      void resultCard.offsetWidth;
      resultCard.classList.add("celebrate");
      spawnCelebration();
    } else {
      resultTitle.textContent = "TIME'S UP!";
      resultSummary.textContent = `Score: ${result.score} • Cisterns not yet full. Try again!`;
      nextLevelBtn.style.display = "none";
    }
    showOverlay(resultOverlay);
  });
  game.init();

  function showOverlay(overlay) {
    [startOverlay, instructionsOverlay, levelOverlay, briefingOverlay, resultOverlay].forEach((el) => {
      el.classList.toggle("hidden", el !== overlay);
    });
  }

  nextLevelBtn.addEventListener("click", () => {
    selectedLevel = Math.min(3, selectedLevel + 1);
    levelCards.forEach((c) => {
      c.classList.toggle("active", Number(c.dataset.level) === selectedLevel);
    });
    const activeCard = document.querySelector(`.level-card[data-level="${selectedLevel}"]`);
    const levelName = activeCard?.dataset.name || `Level ${selectedLevel}`;
    selectedLevelBadge.textContent = `Selected: Level ${selectedLevel} — ${levelName}`;
    celebrationLayer.innerHTML = "";
    if (selectedLevel === 1 || selectedLevel === 2) {
      openBriefing(selectedLevel);
    } else {
      showOverlay(null);
      game.start(selectedLevel);
    }
  });

  restartBtn.addEventListener("click", () => {
    celebrationLayer.innerHTML = "";
    showOverlay(null);
    game.start(selectedLevel);
  });

  menuBtn.addEventListener("click", () => {
    celebrationLayer.innerHTML = "";
    game.stop();
    pauseBtn.textContent = "PAUSE";
    showOverlay(startOverlay);
  });

  pauseBtn.addEventListener("click", () => {
    if (!game.isRunning) return;
    game.togglePause();
    pauseBtn.textContent = game.isPaused ? "RESUME" : "PAUSE";
  });

  function openBriefing(level) {
    if (level === 2) {
      briefingTitle.textContent = "LEVEL 2 — MANTLE FLOW";
      briefingList.innerHTML = `
        <li><strong>1. Control Both Pumps:</strong> Press <code>1</code> or <code>2</code> (then <code>Space</code>/<code>E</code>), or <strong>Click &amp; Hold</strong> on Pump #1 or #2.</li>
        <li><strong>2. Manage Two Lanes:</strong> The left water lane feeds the Left Target; the right lane feeds the Right Target.</li>
        <li><strong>3. Fill Both Targets:</strong> Fill both upper cisterns to <code>100%</code> to earn the dual-cistern bonus!</li>
      `;
      briefingStartBtn.textContent = "START LEVEL 2";
    } else {
      briefingTitle.textContent = "LEVEL 1 — UPPER CRUST";
      briefingList.innerHTML = `
        <li><strong>1. Rotate Screw-Pump:</strong> Hold <code>Space</code> / <code>E</code> near a pump, or <strong>Click &amp; Hold</strong> directly on it.</li>
        <li><strong>2. Move Water:</strong> Rotating clockwise lifts water parcels from the lower channel up the screw.</li>
        <li><strong>3. Fill the Cistern:</strong> Guide water into the glowing target ring below each upper cistern to score!</li>
      `;
      briefingStartBtn.textContent = "START LEVEL 1";
    }
    showOverlay(briefingOverlay);
  }

  playBtn.addEventListener("click", () => {
    if (selectedLevel === 1 || selectedLevel === 2) {
      openBriefing(selectedLevel);
    } else {
      showOverlay(null);
      game.start(selectedLevel);
    }
  });

  briefingStartBtn.addEventListener("click", () => {
    showOverlay(null);
    game.start(selectedLevel);
  });

  instructionsBtn.addEventListener("click", () => {
    showOverlay(instructionsOverlay);
  });

  instructionsBackBtn.addEventListener("click", () => {
    showOverlay(startOverlay);
  });

  levelSelectBtn.addEventListener("click", () => {
    showOverlay(levelOverlay);
  });

  levelBackBtn.addEventListener("click", () => {
    showOverlay(startOverlay);
  });

  levelCards.forEach((card) => {
    card.addEventListener("click", () => {
      levelCards.forEach((c) => c.classList.remove("active"));
      card.classList.add("active");
      selectedLevel = Number(card.dataset.level) || 1;
      const levelName = card.dataset.name || `Level ${selectedLevel}`;
      selectedLevelBadge.textContent = `Selected: Level ${selectedLevel} — ${levelName}`;
    });
  });
});
