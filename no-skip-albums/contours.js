window.albumContours = (() => {
  // Hand-traced regions in a 227-unit square crop. Separate paths emit
  // independent fronts; lower gains keep interior details behind silhouettes.
  // Close paths outside the crop where the subject runs off the cover.
  const regions = {
    "michael-jackson-invincible": [
      [1, "M39 -5 Q10 43 26 115 Q29 159 51 179 L84 210 Q115 228 151 210 Q196 179 201 150 Q229 42 183 -5Z"],
      [.75, "M38 69 Q65 44 94 72 Q67 87 38 69Z M140 73 Q167 44 194 73 Q165 88 140 73Z"],
      [.55, "M30 89 Q58 116 77 151 Q40 135 30 89Z M201 89 Q175 114 158 151 Q192 136 201 89Z"],
      [.45, "M94 130 Q115 107 139 131 Q117 145 94 130Z M77 159 Q118 165 160 158 Q117 184 77 159Z"]
    ],
    "michael-jackson-xscape": [
      [1, "M38 81 C51 39 212 95 196 139 C181 185 21 123 38 81Z"],
      [.9, "M67 119 Q62 51 107 41 Q155 35 162 97 L167 143 Q136 197 75 161Z"],
      [.55, "M84 128 Q79 95 119 87 Q154 104 144 148 Q107 142 84 128Z"]
    ],
    "dwn-fwm": [
      [1, "M54 138 C51 56 162 58 173 137 L167 179 Q113 225 60 179Z"],
      [1, "M82 125 A36 36 0 1 0 154 125 A36 36 0 1 0 82 125Z"],
      [.65, "M-12 178 C-12 120 239 120 239 178 C239 236 -12 236 -12 178Z"],
      [.5, "M44 178 C44 146 184 146 184 178 C184 211 44 211 44 178Z"]
    ],
    "apricot-princess": [
      [1, "M2 234 L22 163 L16 102 Q18 75 54 60 Q38 6 77 2 Q110 2 98 55 L92 69 L78 77 L89 105 L79 146 L119 145 L129 164 L83 161 L155 229Z"],
      [.7, "M22 93 Q42 65 67 117 L82 158 L150 229 L120 234 L63 183Z"],
      [.55, "M55 41 Q65 21 86 18 L101 32 L92 68 Q66 69 55 41Z"]
    ],
    "bobby-caldwell": [
      [1, "M35 114 L73 115 L109 107 L117 96 L125 99 L121 114 L136 117 L147 144 L132 145 L133 159 L123 159 L125 146 L39 148Z"],
      [.85, "M-5 171 Q116 138 232 181 V235 H-5Z"],
      [.9, "M176 91 A63 63 0 1 0 302 91 A63 63 0 1 0 176 91Z"]
    ],
    "heaven-knows": [
      [1, "M20 234 Q15 51 48 19 Q75 -7 101 7 Q183 -3 188 93 L174 181 L179 234Z"],
      [.95, "M60 118 Q58 36 123 20 Q187 27 187 119 Q186 175 143 203 Q117 221 80 185 Q61 160 60 118Z"],
      [.6, "M73 94 Q88 74 110 91 Q91 103 73 94Z M137 91 Q156 73 174 94 Q156 103 137 91Z"],
      [.5, "M55 236 L82 216 L83 187 Q121 230 161 187 L163 212 L195 236Z M97 152 Q123 129 153 152 Q126 190 97 152Z"]
    ],
    "jackman": [
      [1, "M48 235 L58 186 Q27 189 46 154 Q47 134 70 129 Q50 88 80 87 Q109 87 94 126 Q128 132 105 180 L99 193 L110 235Z"],
      [.7, "M40 173 L86 157 L106 164 L98 185 L77 179 L43 185Z"],
      [.65, "M193 -6 L155 83 L167 79 L165 138 L135 139 L144 168 L185 183 L217 235 H235 V-6Z"],
      [.4, "M-5 143 L53 109 L119 138 L157 169 L216 231 H-5Z"]
    ],
    "alone-at-prom": [
      [1, "M60 173 L74 128 L82 75 L111 28 Q125 18 123 32 L98 74 L137 34 Q159 22 147 42 L124 73 Q144 77 155 98 L165 106 L150 133 L118 158 L99 169 L91 188Z M113 117 Q118 76 144 101 L128 114Z"],
      [.65, "M76 105 Q107 59 130 77 Q154 84 155 105 L142 103 Q125 82 114 117 L105 134Z"],
      [.55, "M35 234 L64 166 L97 178 L75 234Z"]
    ],
    "zindagi-na-milegi-dobara": [
      [1, "M-3 115 L5 86 L14 81 Q9 59 21 59 Q33 58 29 81 L36 88 L40 133 L33 116 L30 140 L20 158 L24 193 L11 198 L6 159 L8 137 L-3 136Z"],
      [1, "M42 118 L40 71 L55 55 Q50 33 63 34 Q74 38 68 55 L84 68 L78 107 L71 112 L72 190 L52 190 L48 115Z"],
      [1, "M75 78 L89 61 Q82 41 96 40 Q110 41 103 61 L119 71 L112 108 L106 198 L86 198 L84 128 L76 122Z"],
      [1, "M110 98 Q108 71 124 70 Q111 55 128 48 Q142 48 138 68 Q155 77 148 110 L143 126 L149 194 L115 197 L119 118Z"],
      [1, "M151 139 L157 108 L165 83 Q161 50 179 56 Q197 75 187 97 L177 109 L189 145Z"]
    ]
  };

  const cache = new WeakMap();
  const side = 120;
  const count = side * side;

  function edgeMap(ctx, cover) {
    // Downsampling suppresses grain. Use color contrast as well as luminance
    // so equal-brightness boundaries (e.g. the orange sun) still register.
    ctx.drawImage(cover, 0, 0, side, side);
    const data = ctx.getImageData(0, 0, side, side).data;
    const edges = new Float32Array(count);
    for (let i = side; i < count - side; i++) {
      if (i % side === 0 || i % side === side - 1) continue;
      let power = 0;
      for (let j = 4 * i; j < 4 * i + 3; j++) {
        power += (data[j + 4] - data[j - 4]) ** 2 +
          (data[j + side * 4] - data[j - side * 4]) ** 2;
      }
      edges[i] = Math.min(1, Math.sqrt(power) / 200);
    }
    return edges;
  }

  function distanceField(ctx, path, edges) {
    ctx.clearRect(0, 0, 227, 227);
    ctx.fill(new Path2D(path), "evenodd");
    const pixels = ctx.getImageData(0, 0, side, side).data;
    const mask = new Uint8Array(count);
    const distance = new Float32Array(count).fill(Infinity);
    for (let i = 0; i < count; i++) mask[i] = pixels[4 * i + 3] >= 128;

    // Two-pass chamfer transform. Only seed the traced silhouette, favoring
    // the high-contrast side of each boundary in the original photograph.
    for (let i = 0; i < count; i++) {
      if ((i % side && mask[i] !== mask[i - 1]) || (i >= side && mask[i] !== mask[i - side])) {
        distance[i] = 1 - edges[i];
      }
      if (i % side) distance[i] = Math.min(distance[i], distance[i - 1] + 1);
      if (i < side) continue;
      distance[i] = Math.min(distance[i], distance[i - side] + 1);
      if (i % side) distance[i] = Math.min(distance[i], distance[i - side - 1] + Math.SQRT2);
      if (i % side < side - 1) distance[i] = Math.min(distance[i], distance[i - side + 1] + Math.SQRT2);
    }
    for (let i = count - 1; i >= 0; i--) {
      if (i % side < side - 1) distance[i] = Math.min(distance[i], distance[i + 1] + 1);
      if (i >= count - side) continue;
      distance[i] = Math.min(distance[i], distance[i + side] + 1);
      if (i % side) distance[i] = Math.min(distance[i], distance[i + side - 1] + Math.SQRT2);
      if (i % side < side - 1) distance[i] = Math.min(distance[i], distance[i + side + 1] + Math.SQRT2);
    }
    for (let i = 0; i < count; i++) if (mask[i]) distance[i] *= -1;
    return { mask, distance };
  }

  function prepare(image, cover, cols, rows) {
    const paths = regions[image.src.split("/").pop().split(".")[0]];
    if (!paths || cache.has(cover)) return;
    const buffer = document.createElement("canvas");
    buffer.width = buffer.height = side;
    const ctx = buffer.getContext("2d", { willReadFrequently: true });
    const edges = edgeMap(ctx, cover);
    ctx.scale(side / 227, side / 227);
    const fields = paths.map(([gain, path]) => {
      const { mask, distance } = distanceField(ctx, path, edges);
      const vectors = new Float32Array(cols * rows * 5);
      for (let k = 0; k < cols * rows; k++) {
        const x = Math.floor((k % cols + .5) * side / cols);
        const y = Math.floor((Math.floor(k / cols) + .5) * side / rows);
        const i = y * side + x;
        const dx = distance[i + Math.min(2, side - x - 1)] - distance[i - Math.min(2, x)];
        const dy = distance[i + side * Math.min(2, side - y - 1)] - distance[i - side * Math.min(2, y)];
        const length = Math.max(1, Math.hypot(dx, dy));
        const nx = dx / length, ny = dy / length;
        // Unsigned travel in raster pixels, outward normal and unit tangent.
        vectors.set([Math.round(Math.abs(distance[i]) * cover.width / side), nx, ny, -ny, nx], k * 5);
      }
      return { gain, mask, distance, vectors };
    });
    cache.set(cover, { edges, fields });
  }

  return { prepare, get: cover => cache.get(cover) };
})();
