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
    const geometry = window.albumContours.get(sheet);
    if (!geometry) return null;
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
        cells.push({ x, y, phase: x * .11 + y * .18, dx: 0, dy: 0, vx: 0, vy: 0 });
      }
    }

    // Evaluate each pulse once per travel distance, then superpose its
    // contributions in each glyph's local contour frames.
    const wave = new Float32Array(Math.ceil(Math.hypot(canvas.width, canvas.height)) + 1);
    const detail = new Float32Array(wave.length);
    const hits = [];
    let bass = 0, treble = 0, average = 0, lastHit = -1, phase = 0;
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
        const sub = band(20, 95), upper = band(95, 250);
        low = 1.6 * sub + .8 * upper;
        high = Math.min(1, 3 * band(2500, 10000));
        // Compare the attack to both a fast envelope and the recent bass floor.
        const attack = low - bass;
        if (attack > .055 + average * .09 && low > average * 1.04 && time - lastHit > .15) {
          const strength = Math.min(1, low * .65 + attack * 1.8);
          const depth = sub / (sub + upper);
          hits.push({
            start: time, strength,
            speed: 320 + 320 * strength + 100 * depth,
            frequency: 52 - 22 * depth,
            reach: 42 + 145 * strength
          });
          lastHit = time;
        }
        average += (low - average) * (1 - Math.exp(-dt * 2));
      }
      bass += (low - bass) * (1 - Math.exp(-dt * (released ? 6 : 18)));
      treble += (high - treble) * (1 - Math.exp(-dt * 25));
      while (hits.length && time - hits[0].start > 1.25) hits.shift();
      phase += dt * (12 + 8 * bass);
      for (let d = 0; d < wave.length; d++) {
        let force = 5 * bass * Math.sin(phase - d * .045) * Math.exp(-d / 105);
        for (const hit of hits) {
          const age = time - hit.start - d / hit.speed;
          if (age >= 0) force -= 21 * hit.strength * Math.sin(age * hit.frequency) *
            Math.exp(-age * 7 - d / hit.reach);
        }
        wave[d] = force;
        detail[d] = 2.4 * treble * Math.exp(-d / 32);
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Substep the damped springs so a dropped frame cannot destabilize them.
      const steps = Math.ceil(dt * 120) || 1;
      const step = dt / steps;
      let motion = 0;
      for (let k = 0; k < cells.length; k++) {
        const cell = cells[k];
        const { x, y } = cell;
        const jitter = Math.sin(cell.phase + time * 68);
        let fx = 0, fy = 0;
        for (const { gain, vectors } of geometry.fields) {
          const i = k * 5;
          const d = vectors[i];
          const normal = wave[d] * gain;
          const tangent = detail[d] * jitter * gain;
          fx += normal * vectors[i + 1] + tangent * vectors[i + 3];
          fy += normal * vectors[i + 2] + tangent * vectors[i + 4];
        }
        // Soft limit constructive interference without flattening softer attacks.
        const limit = 1 / Math.sqrt(1 + (fx * fx + fy * fy) / 324);
        for (let i = 0; i < steps; i++) {
          cell.vx += ((fx * limit - cell.dx) * 3600 - cell.vx * 55) * step;
          cell.vy += ((fy * limit - cell.dy) * 3600 - cell.vy * 55) * step;
          cell.dx += cell.vx * step;
          cell.dy += cell.vy * step;
        }
        motion = Math.max(motion, Math.abs(cell.dx), Math.abs(cell.dy),
          Math.abs(cell.vx) / 60, Math.abs(cell.vy) / 60);
        const u = x + Math.round(cell.dx);
        const v = y + Math.round(cell.dy);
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
