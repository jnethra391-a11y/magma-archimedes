document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const startOverlay = document.getElementById("start-overlay");
  const startBtn = document.getElementById("start-btn");

  const hudElements = {
    depth: document.getElementById("hud-depth"),
    heat: document.getElementById("hud-heat")
  };

  const game = new MagmaGame(canvas, hudElements);
  game.init();

  startBtn.addEventListener("click", () => {
    startOverlay.classList.add("hidden");
    game.start();
  });
});
