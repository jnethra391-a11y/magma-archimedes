document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const startOverlay = document.getElementById("start-overlay");
  const instructionsOverlay = document.getElementById("instructions-overlay");
  const levelOverlay = document.getElementById("level-overlay");
  const briefingOverlay = document.getElementById("briefing-overlay");
  const resultOverlay = document.getElementById("result-overlay");
  const resultCard = document.getElementById("result-card");
  const resultTitle = document.getElementById("result-title");
  const resultSummary = document.getElementById("result-summary");

  const playBtn = document.getElementById("play-btn");
  const levelSelectBtn = document.getElementById("level-select-btn");
  const instructionsBtn = document.getElementById("instructions-btn");
  const instructionsBackBtn = document.getElementById("instructions-back-btn");
  const levelBackBtn = document.getElementById("level-back-btn");
  const briefingStartBtn = document.getElementById("briefing-start-btn");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const restartBtn = document.getElementById("restart-btn");
  const menuBtn = document.getElementById("menu-btn");
  const selectedLevelBadge = document.getElementById("selected-level-badge");
  const levelCards = document.querySelectorAll(".level-card");

  const hudElements = {
    score: document.getElementById("hud-score"),
    time: document.getElementById("hud-time"),
    target: document.getElementById("hud-target"),
    hintBanner: document.getElementById("hint-banner")
  };

  let selectedLevel = 1;

  const game = new MagmaGame(canvas, hudElements, (result) => {
    resultCard.classList.remove("celebrate");
    if (result.won) {
      resultTitle.textContent = `LEVEL ${result.level} COMPLETED!`;
      resultSummary.textContent = `Score: ${result.score} • Time Left: ${Math.ceil(result.timeRemaining)}s`;
      nextLevelBtn.style.display = "block";
      void resultCard.offsetWidth;
      resultCard.classList.add("celebrate");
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
    selectedLevelBadge.textContent = `Selected: Level ${selectedLevel}`;
    showOverlay(null);
    game.start(selectedLevel);
  });

  restartBtn.addEventListener("click", () => {
    showOverlay(null);
    game.start(selectedLevel);
  });

  menuBtn.addEventListener("click", () => {
    game.stop();
    showOverlay(startOverlay);
  });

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
