(() => {
  const { sin, cos, PI, sqrt, hypot } = Math;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = (t, a, b) => {
    const u = clamp((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  const noise = i => (sin(i * 127.1 + 19) * 43758.5453 % 1 + 1) % 1;
  const ink = "#171717", steel = "#526C87", orange = "#F58025", rust = "#B73522";
  const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

  // Rasterize the only two allowed glyphs once. Each cell gets its own tint,
  // coverage and weight without a font lookup or a fillText call per frame.
  function glyphMasks() {
    const g = canvas(5, 8).getContext("2d", { willReadFrequently: true });
    g.textAlign = "center";
    return ["H", "U", "H", "U"].map((letter, i) => {
      g.clearRect(0, 0, 5, 8);
      g.font = `${i < 2 ? 400 : 700} 8px monospace`;
      g.fillText(letter, 2.5, 7);
      return g.getImageData(0, 0, 5, 8).data.filter((_, k) => k % 4 === 3);
    });
  }
  const masks = glyphMasks();

  function print(frame, samples, output) {
    const { width, height } = samples.canvas;
    samples.clearRect(0, 0, width, height);
    samples.drawImage(frame, 0, 0, width, height);
    const pixels = samples.getImageData(0, 0, width, height).data;
    const dst = output.data;
    dst.fill(0);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const a = pixels[i + 3] / 255;
        if (a < .035) continue;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const darkness = 1 - (.2126 * r + .7152 * g + .0722 * b) / 255;
        const grain = ((x * 73 ^ y * 151 ^ x * y * 31) & 255) / 256;
        if (a < .22 && grain > .25 + a * 3) continue;
        const mask = masks[((x + y) & 1) + (darkness * 1.6 + .22 > grain ? 2 : 0)];
        const opacity = Math.min(1, a ** .72 * 1.3);
        const tint = 1.32 + grain * .11;
        const red = 250 - (250 - r) * tint;
        const green = 250 - (250 - g) * tint;
        const blue = 250 - (250 - b) * tint;
        for (let row = 0; row < 8; row++) {
          let j = ((y * 8 + row) * output.width + x * 5) * 4;
          for (let col = 0; col < 5; col++, j += 4) {
            dst[j] = red;
            dst[j + 1] = green;
            dst[j + 2] = blue;
            dst[j + 3] = mask[row * 5 + col] * opacity;
          }
        }
      }
    }
  }

  // All coordinates below are illustration units, independent of glyph size.
  function painter(c) {
    function gradient(x, y, X, Y, ...stops) {
      const g = c.createLinearGradient(x, y, X, Y);
      stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
      return g;
    }
    function rect(x, y, w, h, fill) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    function oval(x, y, w, h, fill, angle = 0) {
      c.beginPath();
      c.ellipse(x, y, w, h, angle, 0, PI * 2);
      c.fillStyle = fill;
      c.fill();
    }
    function path(d, fill, stroke, width = 1) {
      const p = new Path2D(d);
      if (fill) { c.fillStyle = fill; c.fill(p); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(p); }
    }
    function line(x, y, X, Y, color, width = 1) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    function at(x, y, angle, draw, scale = 1) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(scale, scale);
      draw();
      c.restore();
    }

    function orbit(t, w) {
      // Quadratic Bezier with evenly spaced x control points.
      const altitude = u => 79 * (1 - u) ** 2 + 70 * u * (1 - u) + 30 * u ** 2;
      for (let i = 0; i < 3; i++) {
        const u = (.20 + i / 3 + t / 30) % 1;
        const x = w + 42 - (w + 84) * u;
        const flash = Math.max(0, cos((t - 4.4 - i * .48) * PI / 5)) ** 90;
        for (let j = 4; j < 15; j++) {
          oval(x + j * 11, altitude(u - j * 11 / (w + 84)), 1.6, 1.2, `rgba(82,108,135,${.34 - j * .022})`);
        }
        at(x, altitude(u), .14 + .09 * sin(t * .53 + i), () => {
          rect(-31, -2, 62, 4, "#bb8838");
          for (const s of [-1, 1]) {
            const left = s < 0 ? -37 : 11;
            rect(left, -9, 26, 18, "#849cb0");
            for (let k = 0; k < 4; k++) {
              for (let j = 0; j < 2; j++) {
                rect(left + 1 + k * 6.4, -8 + j * 8.5, 5.1, 7, (k + j) % 2 ? "#29466C" : "#203550");
              }
            }
            rect(left, -9, 26, 18, `rgba(255,255,255,${flash * .78})`);
          }
          rect(-8, -11, 16, 22, gradient(-8, 0, 8, 0, ink, "#bac4ce", "#555555"));
          rect(-7, 6, 14, 4, "#bb8838");
          line(0, -8, 3, -19, ink, 2);
          path("M-7 -16 Q-3 -4 10 -12Z", "#738599", "#343434");
          oval(3, -19, 2, 2, "#b68846");
        }, .75);
      }
    }

    function launch(t, scale, floor) {
      const age = (t + 8.85) % 18;
      const turn = age / 16;
      const horizon = floor + 270 * scale;
      const x = (646 + 76 * turn ** 3) * scale;
      const y = horizon - (horizon + 230) * turn ** 1.55;
      c.save();
      c.beginPath();
      c.rect(0, 0, 900, horizon);
      c.clip();
      c.globalAlpha = ease(age, 0, 1.6) * (1 - ease(age, 15, 17.9));
      at(x, y, .06 + .32 * turn ** 2, () => {
        for (let i = 0; i < 63; i++) {
          const d = (noise(i) + t * .27) % 1;
          const spread = 8 + d * 39;
          oval((noise(i + 77) - .5) * spread + d * d * 20, 176 + d * 220,
            spread * .6, spread * .8, `rgba(89,86,87,${.085 * (1 - d)})`);
        }
        const length = 88 + 11 * sin(t * 31) + 7 * cos(t * 49);
        for (let i = 0; i < 165; i++) {
          const d = (noise(i + 8) + t * (1.3 + noise(i))) % 1;
          const dx = (noise(i + 22) - .5) * (12 + 22 * d) + 3 * d * cos(21 * t + d * 13);
          oval(dx, 144 + d * length, 1 + 4 * (1 - d), 3 + 9 * (1 - d),
            `rgba(210,65,11,${.84 * (1 - d)})`);
        }
        path(`M-7 143 Q-13 165 2 ${144 + length} Q12 169 7 143Z`,
          gradient(0, 144, 0, 144 + length, "#FF681C", "#FF681C", "#C6531200"));
        path(`M-5 144 Q-6 165 0 ${144 + length * .68} Q8 164 5 144Z`, "#FFA321");
        for (let i = 0; i < 24; i++) {
          const d = (noise(i) + t * 1.5) % 1;
          oval((noise(i + 99) - .5) * 48 * d, 153 + d * length, 1.2, 2.4, "#ffa321bc");
        }
        const metal = gradient(-10, 0, 10, 0, "#454954", "#acb6c1", "#fafaf9", "#858585", "#343434");
        path("M0 0 Q12 8 12 23 V39 L8 46 V138 H-8 V46 L-12 39 V23 Q-12 8 0 0Z", metal, "#343434", 1.8);
        rect(-9, 57, 18, 17, ink);
        rect(-9, 135, 18, 9, "#343434");
        for (const j of [-6, 0, 6]) rect(j - 2, 143, 4, 4, ink);
        for (const j of [38, 47, 79, 123, 132]) rect(-8, j, 16, 1.6, "#555555");
        rect(4, 75, 2, 56, steel);
        line(-8, 137, -4, 109, ink, 2);
        line(8, 137, 4, 109, ink, 2);
      });
      c.restore();
    }

    function balloon(t, scale, floor) {
      const x = (852 + 5 * sin(t * .39)) * scale;
      const y = floor * .50 + 131 * scale + 4 * sin(t * .64);
      at(x, y, 0, () => {
        const shade = c.createRadialGradient(-13, -18, 2, 0, 0, 49);
        ["#fafaf9", "#c0cad3", "#768599", "#343434"].forEach((s, i) => shade.addColorStop(i / 3, s));
        path("M-4 43 C-10 31 -40 14 -38 -11 C-35 -55 35 -55 38 -11 C40 14 10 31 4 43Z", shade, steel, 2);
        path("M0 -43 C-26 -37 -26 1 -3 39 M0 -43 C26 -37 26 1 3 39", null, "#526c8777", 1.6);
        rect(-4, 41, 8, 6, "#343434");
        at(0, 46, .19 * sin(t * 1.68), () => {
          line(0, 0, 0, 21, "#343434", 2);
          path("M-8 28 L0 19 L8 28", null, ink, 1.6);
          rect(-9, 27, 18, 13, "#C65312");
          rect(-7, 28, 12, 9, orange);
          rect(-4, 31, 5, 4, ink);
        });
      }, Math.min(scale, .69 * scale + floor / 420));
    }

    const deck = x => 284 - (x - 380) * .054;
    function bridge() {
      const fade = gradient(350, 0, 896, 0, "#526c8700", "#526c8744", "#526c8766", "#526c8700");
      path("M350 290 Q460 221 523 257 T673 241 Q758 207 808 221 L896 201 V294Z", fade);
      for (const offset of [-1, 1]) {
        const far = 551 + offset * 14, near = 777 + offset * 21;
        const cable = x => {
          if (x < far) return 188 + 82 * ((far - x) / 166) ** .65;
          if (x > near) return 144 + 98 * ((x - near) / 102) ** .77;
          const u = (x - far) / (near - far);
          return 188 - 44 * u + 302 * u * (1 - u);
        };
        for (let x = 391; x < 878; x++) {
          line(x, cable(x), x + 1, cable(x + 1), offset < 0 ? "#91301f" : rust, 3.8);
          if (x % 11 === 0) line(x, cable(x), x, deck(x), "#a43724cc", 1.65);
        }
      }
      for (const [x, y, s] of [[551, 184, .68], [777, 140, 1]]) {
        at(x, y, 0, () => {
          for (const side of [-21, 21]) {
            rect(side - 6, 0, 13, 164, gradient(side - 6, 0, side + 7, 0, "#ed632c", rust, "#78291D"));
            rect(side + 5, 0, 4, 164, "#67251c");
            rect(side - 8, 151, 19, 14, "#78291D");
            oval(side, -2, 2.5, 3, orange);
          }
          for (const h of [9, 32, 57, 84, 110, 142]) {
            rect(-19, h, 39, 10, rust);
            rect(-17, h + 7, 36, 4, "#78291D");
          }
        }, s);
      }
      path("M374 284 L884 256 L884 274 L374 292Z", "#78291D");
      line(374, 284, 884, 256, rust, 6);
      for (let x = 390; x < 878; x += 13) {
        line(x, deck(x) + 3, x + 7, deck(x) + 9, "#df6031", 2);
        line(x + 7, deck(x) + 9, x + 13, deck(x) + 3, "#df6031", 2);
      }
    }

    function bay(t) {
      for (let i = 0; i < 20; i++) {
        const x = 395 + ((i * 103 + t * (i % 2 ? 26 : -22)) % 480 + 480) % 480;
        rect(x, deck(x) - 3, 5, 3, i % 2 ? "#fff3ca" : orange);
      }
      for (let i = 0; i < 170; i++) {
        const x = 431 + noise(i) * 444 + 5 * sin(i + t);
        const y = 302 + noise(i + 1) * 34;
        rect(x, y, 4 + 22 * noise(i + 2), 2 + sin(t * 2 + i),
          Math.abs(x - 770) < 34 || Math.abs(x - 540) < 20 ? "#b7352255" : "#526c8738");
      }
      for (let i = 0; i < 32; i++) {
        oval(620 + 192 * sin(t * .09 + i * 3.2), 297 + 11 * cos(i + .23 * t), 75, 9, "#fafafa35");
      }
    }

    function room() {
      const walnut = gradient(42, 0, 153, 0, "#39271D", "#936344", "#68432C");
      for (let i = 0; i < 15; i++) {
        line(55 + i * 46, 315, 10 + i * 55, 360, "#68432c26", 1.6);
        rect(35 + noise(i) * 508, 313 + noise(i + 4) * 44, 140, 1.7, "#68432c32");
      }
      rect(43, 110, 110, 206, walnut);
      path("M43 110 L55 102 H164 L153 110Z", "#ad8060");
      path("M153 110 L164 102 V305 L153 316Z", "#39271D");

      // Silver film camera resting on the shelf.
      oval(105, 106, 34, 3, "#39271d99");
      rect(77, 69, 11, 5, ink);
      path("M72 74 H91 L97 65 H111 L117 74 H132 V105 H72Z", ink);
      rect(73, 75, 58, 8, "#c8c9c5");
      rect(74, 101, 56, 3, "#a9acae");
      rect(120, 76, 7, 5, ink);
      oval(83, 89, 3, 3, rust);
      oval(104, 89, 16, 16, "#d1d2cf");
      oval(104, 89, 13, 13, ink);
      oval(104, 89, 9, 9, steel);
      oval(104, 89, 6, 6, "#101e2b");
      oval(100, 85, 3, 3, "#edf6ff");

      const spines = ["#a87550", "#343434", "#963f29", "#cec3a6", steel, "#5d675e", "#b69262"];
      for (let row = 0; row < 4; row++) {
        const y = 157 + row * 50;
        rect(50, y - 41, 96, 41, "#39271D");
        for (let x = 52, i = row * 37; x < (row === 2 ? 137 : 103); i++) {
          const h = 21 + noise(i) * 18, w = 5 + noise(i + 8) * 6;
          rect(x, y - h, w, h, spines[i % 7]);
          rect(x + 1, y - h + 5, w - 2, 2, "#e6c684");
          rect(x + 1, y - 6, w - 2, 1.6, "#d5c6b2");
          x += w + 1.6;
        }
        if (row === 1) {
          at(127, y, 0, () => {
            path("M-5 0 V-26 L0 -39 L5 -26 V0Z", "#e1ddd5");
            path("M-4 -12 L-12 0 H-4 M4 -12 L12 0 H4 M-5 -26 L0 -39 L5 -26Z", orange);
            oval(0, -19, 3, 3, steel);
          });
        } else if (row !== 2) {
          for (let j = 0; j < 4; j++) {
            rect(111 + j % 2 * 3, y - 7 - j * 7, 30, 6, spines[j + row]);
          }
        }
        rect(46, y, 105, 3, "#b4835e");
      }
      rect(173, 250, 100, 68, "#68432C");
      rect(179, 262, 88, 49, "#39271D");
      for (let i = 0; i < 13; i++) line(184 + i * 5, 307, 192 + i * 5, 266, spines[i % 7], 3);
      path("M170 249 L183 223 H279 L273 249Z", "#ac7950");
      rect(170, 249, 103, 10, "#39271D");
      for (const x of [250, 262]) oval(x, 254, 3, 3, "#bbb");
    }

    function vinyl(t) {
      at(216, 236, 0, () => {
        c.scale(1, .37);
        oval(0, 0, 37, 37, ink);
        at(0, 0, t * 3.49, () => {
          path("M0 0 L-32 -10 L-27 -20Z M0 0 L32 10 L27 20Z", "#555555");
          oval(0, 0, 13, 13, orange);
          rect(-3, -12, 6, 8, "#39271D");
          oval(0, 0, 2, 2, "#fafafa");
        });
      });
      oval(264, 229, 6, 5, ink);
      line(264, 229, 235 + 2 * sin(t * .36), 241, "#d4d8de", 4);
      rect(232 + 2 * sin(t * .36), 238, 8, 5, "#343434");
    }

    // Solve a two-bone chain from a planted ankle or a moving wrist.
    function joint([x, y], [X, Y], a, b, bend) {
      const d = hypot(X - x, Y - y);
      const along = (d * d + a * a - b * b) / (2 * d);
      const side = bend * sqrt(Math.max(0, a * a - along * along));
      return [x + ((X - x) * along - (Y - y) * side) / d,
        y + ((Y - y) * along + (X - x) * side) / d];
    }

    function sleeve([x, y], [X, Y], r, end, stripe) {
      const d = hypot(X - x, Y - y);
      at(x, y, Math.atan2(Y - y, X - x), () => {
        const cloth = gradient(0, -r, 0, r, "#858585", "#fafaf9", "#D8D8D8", "#acb1ba", "#555555");
        path(`M0 ${-r} Q${d * .62} ${-r - 3} ${d} ${-end} Q${d + end} 0 ${d} ${end}
          Q${d * .45} ${r + 4} 0 ${r} Q${-r * 1.6} 0 0 ${-r}`, cloth, "#343434", 2.3);
        if (stripe) {
          line(1, -r + 4, d - 3, -end + 4, ink, 5);
          line(1, -r + 3, d - 3, -end + 3, orange, 2.8);
        }
        path(`M${d - 12} ${end} l-8 -12 14 11 -4 -9 8 9`, "#737985");
      });
    }

    function head() {
      path("M-15 -6 L-17 27 L5 32 L7 8Z", "#85492e");
      path("M-20 -8 C-22 -36 17 -37 19 -11 L18 -4 L24 4 L19 6 Q19 21 12 21 Q-13 18 -20 -8",
        gradient(-17, 0, 20, 0, "#61321e", "#ad6640", "#e5a16b"), "#39271D", 1.8);
      path("M-16 10 Q-27 3 -25 -12 L-30 -9 L-23 -22 L-28 -22 Q-21 -31 -11 -30 L-14 -36 L0 -32 Q9 -38 18 -30 L24 -31 L21 -25 L27 -24 Q21 -12 9 -15 L13 -19 L-3 -13 L-8 1 L-12 -3Z", ink);
      path("M-21 -21 Q-10 -32 4 -28 L-6 -24 L10 -26 L-11 -19Z", "#434047");
      oval(-10, 1, 5, 7, "#be774c");
      line(5, -6, 16, -5, ink, 3);
      oval(13, -1, 2.4, 2.7, ink);
      line(12, 11, 19, 10, "#5c281b", 2);
    }

    function fencer(t) {
      const phase = (t + .09 * sin(.8 * t)) % 10;
      const step = (a, b) => ease(phase, a, b);
      const lunge = step(3.14, 3.6) - step(4.2, 5.48);
      const reach = step(3, 3.32) - step(4.45, 5.5);
      const front = 21 * (step(2, 2.43) - step(6, 6.5));
      const rear = 21 * (step(2.46, 2.97) - step(5.5, 5.97));
      const breath = (1 - lunge) * (2 * sin(t * 3) + 1.3 * sin(t * 6));
      const hip = [338 + (front + rear) / 2 + 51 * lunge + breath, 244 + 27 * lunge + breath];
      const back = [261 + rear, 337], lead = [411 + front + 59 * (step(3.22, 3.6) - step(4.35, 5.4)), 337];
      const shoulder = [hip[0] + 15 + 31 * lunge, hip[1] - 80 + 10 * lunge + breath];
      const wrist = [shoulder[0] + 84 + 30 * reach, shoulder[1] + 24 - 28 * reach + breath];
      const free = [shoulder[0] - 105 - 18 * lunge, shoulder[1] - 49 + 64 * lunge];
      oval(hip[0], 350, 132 + 42 * lunge, 8, "#39271d24");
      for (const foot of [back, lead]) {
        const forward = foot === lead;
        const knee = joint(hip, foot, 73, 71, forward ? -1 : 1);
        oval(foot[0], 350, 32, 4, "#39271d55");
        sleeve(hip, knee, 22, 16, forward);
        sleeve(knee, foot, 15, 9, false);
        at(...foot, 0, () => {
          if (!forward) c.scale(-.78, 1);
          path("M-11 -5 L8 -5 Q13 3 29 6 L32 13 H-12Z", "#d8d8d8", ink, 2.5);
          line(-9, 8, 24, 9, orange, 3);
          line(-1, -3, 10, 6, ink, 4);
        });
      }
      const elbow = joint(shoulder, free, 64, 61, -1);
      sleeve(shoulder, elbow, 15, 11, false);
      sleeve(elbow, free, 11, 8, true);
      at(...free, lunge * -1, () => {
        path("M7 3 L-3 7 L-15 1 L-21 -8 L-5 -5 L-8 -13 L3 -8Z", "#a25b35", "#39271d", 2);
      });
      at(...hip, Math.atan2(shoulder[0] - hip[0], hip[1] - shoulder[1]), () => {
        const silk = gradient(-32, -40, 30, -48, "#555555", "#a7adb5", "#D8D8D8", "#fafaf9", "#858585");
        path("M-24 8 Q-19 -27 -32 -53 Q-39 -88 -14 -91 H11 Q38 -87 30 -54 L23 -20 L29 4 Q0 19 -24 8Z", silk, "#343434", 3);
        path("M-23 -47 L13 -27 L-20 -36 L-12 -25 L13 -17 L-22 -21 M23 -42 L7 -28 L24 -35", "#858585");
        path("M-24 2 Q0 10 26 -2", null, "#343434", 5);
        line(-12, -87, -7, 1, "#68717d", 2);
      });
      at(shoulder[0] + 5 + lunge * 6, shoulder[1] - 35 + breath, -.07 + .12 * lunge, head);
      line(shoulder[0] - 14, shoulder[1] - 13, shoulder[0] + 14, shoulder[1] - 10, ink, 10);
      line(shoulder[0] - 14, shoulder[1] - 15, shoulder[0] + 14, shoulder[1] - 12, orange, 4);
      const arm = joint(shoulder, wrist, 58, 56, 1);
      sleeve(shoulder, arm, 16, 11, true);
      sleeve(arm, wrist, 12, 8, false);
      const feint = step(6.13, 6.38) - step(6.38, 6.85);
      at(...wrist, -.20 + .16 * reach + .15 * feint + .009 * breath, () => {
        rect(-13, -3, 29, 6, ink);
        oval(1, 0, 11, 9, "#555555");
        oval(14, 0, 6, 16, gradient(8, 0, 20, 0, ink, "#c8d3dc", "#343434"));
        line(19, 0, 180, 0, "#465261", 2.8);
        oval(180, 0, 2, 2, ink);
        if (phase >= 3.6 && phase < 4.2) {
          const x = 20 + step(3.6, 4.2) * 155;
          line(x - 9, 0, x + 9, 0, "#cedbe6", 4);
          line(x, -6, x, 6, steel, 1.6);
        }
      });
    }
    return { at, orbit, launch, balloon, bridge, bay, room, vinyl, fencer };
  }

  function mount(host) {
    const surface = document.createElement("canvas");
    surface.setAttribute("role", "img");
    surface.setAttribute("aria-label", "Animated ASCII diorama: a young fencer in a room overlooking San Francisco, with a bridge, weather balloon, Falcon 9, and three satellites.");
    const home = document.createElement("a");
    home.href = new URL("./", document.currentScript.src);
    home.setAttribute("aria-label", "Home");
    home.style.inset = "0";
    host.append(surface, home);
    // Link bounds use the same room coordinates as room() and vinyl().
    const hotspots = [
      { label: "Reading List", path: "reading-list.html", x: 43, y: 102, w: 121, h: 214 },
      { label: "No-Skip Albums", path: "no-skip-albums/", x: 170, y: 222, w: 109, h: 96 },
      { label: "Photography", path: "photography/", x: 72, y: 65, w: 60, h: 40 },
    ];
    for (const spot of hotspots) {
      const link = document.createElement("a");
      link.href = new URL(spot.path, document.currentScript.src);
      link.setAttribute("aria-label", spot.label);
      link.title = spot.label;
      host.append(link);
      spot.link = link;
    }
    const ctx = surface.getContext("2d");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false, raf = 0, previous = 0, elapsed = 0, draw;

    function resize() {
      const ratio = host.clientHeight / host.clientWidth;
      const mobile = ratio > .55;
      const width = mobile ? 680 : 900;
      const height = width * ratio;
      const cols = mobile ? 332 : 480;
      const rows = Math.round(cols * ratio / 1.6);
      surface.width = cols * 5;
      surface.height = rows * 8;
      const output = ctx.createImageData(surface.width, surface.height);
      const samples = canvas(cols, rows).getContext("2d", { willReadFrequently: true });
      const layer = () => {
        const c = canvas(width * 2, Math.ceil(height * 2)).getContext("2d");
        c.scale(2, 2);
        return c;
      };
      const frame = layer(), base = layer();
      const art = painter(frame), fixed = painter(base);
      const scale = Math.min(width / 900, height / 365);
      const floor = height - 365 * scale;
      for (const { link, x, y, w, h } of hotspots) {
        link.style.left = `${100 * x * scale / width}%`;
        link.style.top = `${100 * (floor + y * scale) / height}%`;
        link.style.width = `${100 * w * scale / width}%`;
        link.style.height = `${100 * h * scale / height}%`;
      }
      fixed.at(0, floor, 0, () => { fixed.bridge(); fixed.room(); }, scale);
      draw = t => {
        frame.clearRect(0, 0, width, height);
        art.launch(t, scale, floor);
        art.orbit(t, width);
        art.balloon(t, scale, floor);
        frame.drawImage(base.canvas, 0, 0, width, height);
        art.at(0, floor, 0, () => { art.bay(t); art.vinyl(t); art.fencer(t); }, scale);
        print(frame.canvas, samples, output);
        ctx.putImageData(output, 0, 0);
      };
      draw(elapsed);
    }
    function tick(now) {
      if (!previous) previous = now;
      if (now - previous >= 32) {
        elapsed += (now - previous) / 1000;
        previous = now;
        draw(elapsed);
      }
      raf = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(raf);
      previous = 0;
      if (visible && !document.hidden && !reduced.matches) raf = requestAnimationFrame(tick);
    }
    // Keep the same pose across full-page links and back/forward restores.
    const playbackKey = "ascii-diorama:elapsed";
    function restorePlayback() {
      if (reduced.matches) return;
      try {
        const saved = Number(sessionStorage.getItem(playbackKey));
        if (Number.isFinite(saved) && saved >= 0) elapsed = saved;
      } catch {
        // Storage may be disabled; the animation still runs locally.
      }
    }
    restorePlayback();
    window.addEventListener("pagehide", () => {
      try {
        sessionStorage.setItem(playbackKey, String(elapsed));
      } catch {
        // Navigation must not depend on storage access.
      }
    });
    window.addEventListener("pageshow", event => {
      if (event.persisted) {
        restorePlayback();
        draw?.(elapsed);
        sync();
      }
    });
    new ResizeObserver(resize).observe(host);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(host);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
  }
  function printCover(image, side = 480) {
    // Match the square object-fit crop, then render once using the header glyphs.
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    if (!size) return;
    const cover = canvas(side, side);
    const ctx = cover.getContext("2d");
    ctx.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2,
      size, size, 0, 0, cover.width, cover.height);
    const output = ctx.createImageData(cover.width, cover.height);
    const samples = canvas(side / 5, side / 8);
    window.albumContours?.prepare(image, cover, samples.width, samples.height);
    print(cover, samples.getContext("2d"), output);
    ctx.putImageData(output, 0, 0);
    cover.dataset.columns = samples.width;
    cover.dataset.rows = samples.height;
    cover.setAttribute("aria-hidden", "true");
    image.after(cover);
    return cover;
  }

  document.querySelectorAll("[data-ascii-diorama]").forEach(mount);
  document.querySelectorAll(".album-card img").forEach(image => {
    if (image.complete) printCover(image);
    else image.addEventListener("load", () => printCover(image), { once: true });
  });
  if (document.querySelector(".photo-gallery")) window.printPhoto = printCover;
})();
