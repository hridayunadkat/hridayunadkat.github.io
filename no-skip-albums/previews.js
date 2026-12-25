(() => {
  let active = null;

  function stop() {
    if (!active) return;
    active.pause();
    active.currentTime = 0;
    active.parentElement.setAttribute("aria-pressed", "false");
    active = null;
  }

  for (const card of document.querySelectorAll(".album-card")) {
    const audio = card.querySelector("audio");
    card.setAttribute("aria-pressed", "false");

    async function play() {
      stop();
      delete card.dataset.hint;
      active = audio;
      try {
        await audio.play();
        if (active === audio) card.setAttribute("aria-pressed", "true");
      } catch (error) {
        if (active !== audio || error.name === "AbortError") return;
        active = null;
        card.dataset.hint = error.name === "NotAllowedError" ? "Click to play" : "Preview unavailable";
      }
    }

    card.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") play();
    });
    card.addEventListener("pointerleave", event => {
      if (event.pointerType !== "mouse") return;
      delete card.dataset.hint;
      if (active === audio) stop();
    });
    card.addEventListener("click", () => active === audio ? stop() : play());
    audio.addEventListener("ended", () => {
      if (active === audio) stop();
    });
  }

  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
})();
