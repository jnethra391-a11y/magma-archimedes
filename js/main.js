document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const startOverlay = document.getElementById("start-overlay");
  const instructionsOverlay = document.getElementById("instructions-overlay");
  const levelOverlay = document.getElementById("level-overlay");
  const briefingOverlay = document.getElementById("briefing-overlay");

  const playBtn = document.getElementById("play-btn");
  const levelSelectBtn = document.getElementById("level-select-btn");
  const instructionsBtn = document.getElementById("instructions-btn");
  const instructionsBackBtn = document.getElementById("instructions-back-btn");
  const levelBackBtn = document.getElementById("level-back-btn");
  const briefingStartBtn = document.getElementById("briefing-start-btn");
  const selectedLevelBadge = document.getElementById("selected-level-badge");
  const levelCards = document.querySelectorAll(".level-card");

  const hudElements = {
    score: document.getElementById("hud-score"),
    time: document.getElementById("hud-time"),
    target: document.getElementById("hud-target"),
    hintBanner: document.getElementById("hint-banner")
  };

  let selectedLevel = 1;

  const game = new MagmaGame(canvas, hudElements);
  game.init();

  function showOverlay(overlay) {
    [startOverlay, instructionsOverlay, levelOverlay, briefingOverlay].forEach((el) => {
      el.classList.toggle("hidden", el !== overlay);
    });
  }

  playBtn.addEventListener("click", () => {
    if (selectedLevel === 1) {
      showOverlay(briefingOverlay);
    } else {
      showOverlay(null);
      game.start(selectedLevel);
    }
  });

  briefingStartBtn.addEventListener("click", () => {
    showOverlay(null);
    game.start(1);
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
