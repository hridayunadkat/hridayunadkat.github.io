(() => {
  let active = null;
  let context, analyser, spectrum, membrane;
  const sources = new WeakMap();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function connect(audio) {
    if (!window.AudioContext || (reduced.matches && !sources.has(audio))) return;
    if (!context) {
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0;
      spectrum = new Float32Array(analyser.frequencyBinCount);
      analyser.connect(context.destination);
    }
    if (context.state !== "running") context.resume().catch(() => {});
    if (!sources.has(audio)) {
      const source = context.createMediaElementSource(audio);
      source.connect(analyser);
      sources.set(audio, source);
    }
  }

  // Sum linear power, not decibels. Square-root compression keeps quiet hits visible.
  function band(low, high) {
    const bin = context.sampleRate / analyser.fftSize;
    let power = 0;
    for (let i = Math.ceil(low / bin); i < high / bin; i++) {
      power += 10 ** (spectrum[i] / 10);
    }
    return power ** .25;
  }

  function vibrate(sheet) {
    // Never write to the original raster: even a pixel read/write round trip can
    // change semi-transparent glyph edges through premultiplied alpha rounding.
    const canvas = sheet.cloneNode();
    const ctx = canvas.getContext("2d");
    ctx.drawImage(sheet, 0, 0);
    sheet.replaceWith(canvas);
    const w = canvas.width / canvas.dataset.columns;
    const h = canvas.height / canvas.dataset.rows;
    const cells = [];
    for (let y = 0; y < canvas.height; y += h) {
      for (let x = 0; x < canvas.width; x += w) {
        const dx = x + w / 2 - canvas.width / 2;
        const dy = y + h / 2 - canvas.height / 2;
        const r = Math.hypot(dx, dy);
        cells.push({ x, y, r: Math.round(r), nx: dx / r, ny: dy / r,
          phase: x * .11 + y * .18, offset: 0, speed: 0 });
      }
    }

    // Cells at the same radius share a driving force, but move independently.
    const field = new Float32Array(Math.ceil(Math.hypot(canvas.width, canvas.height) / 2) + 1);
    const hits = [];
    let bass = 0, treble = 0, average = 0, lastHit = -1;
    let time = 0, previous = performance.now(), released = false, frame;

    function restore() {
      cancelAnimationFrame(frame);
      canvas.replaceWith(sheet);
      membrane = null;
    }

    function update(now) {
      const dt = Math.max(0, Math.min(.05, (now - previous) / 1000));
      previous = now;
      time += dt;
      let low = 0, high = 0;
      if (!released) {
        analyser.getFloatFrequencyData(spectrum);
        low = 1.6 * band(20, 95) + .8 * band(95, 250);
        high = Math.min(1, 3 * band(2500, 10000));
        // Compare the attack to both a fast envelope and the recent bass floor.
        const attack = low - bass;
        if (attack > .055 + average * .09 && low > average * 1.04 && time - lastHit > .15) {
          hits.push({ start: time, strength: Math.min(1, low * .6 + attack * 1.8) });
          lastHit = time;
        }
        average += (low - average) * (1 - Math.exp(-dt * 2));
      }
      bass += (low - bass) * (1 - Math.exp(-dt * (released ? 6 : 18)));
      treble += (high - treble) * (1 - Math.exp(-dt * 25));
      while (hits.length && time - hits[0].start > .85) hits.shift();

      for (let r = 0; r < field.length; r++) {
        let force = 5 * bass * Math.sin(time * 16 - r * .038);
        for (const hit of hits) {
          // A compression front followed by alternating, decaying expansion rings.
          const age = time - hit.start - r / 780;
          if (age >= 0) force -= 19 * hit.strength * Math.sin(age * 39) * Math.exp(-age * 9);
        }
        field[r] = force * Math.min(1, r / 35) * Math.min(1, (field.length - r) / 80);
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Substep the damped springs so a dropped frame cannot destabilize them.
      const steps = Math.ceil(dt * 120) || 1;
      const step = dt / steps;
      let motion = 0;
      for (const cell of cells) {
        const { x, y, r, nx, ny, phase } = cell;
        const target = field[r] + 1.8 * treble * Math.sin(phase + time * 68);
        for (let i = 0; i < steps; i++) {
          cell.speed += ((target - cell.offset) * 3600 - cell.speed * 55) * step;
          cell.offset += cell.speed * step;
        }
        motion = Math.max(motion, Math.abs(cell.offset), Math.abs(cell.speed) / 60);
        const u = x + Math.round(nx * cell.offset);
        const v = y + Math.round(ny * cell.offset);
        ctx.drawImage(sheet, x, y, w, h, u, v, w, h);
      }
      if (released && !hits.length && motion < .1) restore();
      else frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return { restore, release() { released = true; } };
  }

  function stop() {
    if (!active) return;
    membrane?.release();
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
        connect(audio);
        await audio.play();
        if (active !== audio) return;
        if (sources.has(audio) && context.state !== "running") {
          stop();
          card.dataset.hint = "Click to play";
          return;
        }
        card.setAttribute("aria-pressed", "true");
        membrane?.restore();
        const canvas = card.querySelector("canvas");
        if (canvas && sources.has(audio) && !reduced.matches) membrane = vibrate(canvas);
      } catch (error) {
        if (active !== audio || error.name === "AbortError") return;
        stop();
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
