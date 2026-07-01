/*
 * sprite-core.js — 8-bit cozy-game Shiba, 32x32, minimal palette.
 *
 * Style: flat-color sprite, ONE thin 4-connectivity outline.
 * Body/tail/legs shaped after the shiba_pet.png reference: rounder, chunkier
 * body, bigger tail curl, short stubby legs. Front-facing head (both eyes).
 * Poses: stand, walk (4 frames), loaf. Three coat palettes.
 */
(function (root) {
  const SIZE = 32;

  function Buf(w, h) {
    return { width: w || SIZE, height: h || SIZE, data: new Uint8ClampedArray((w || SIZE) * (h || SIZE) * 4) };
  }

  function setPx(buf, x, y, rgb, a) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return;
    if (a === undefined) a = 255;
    if (a <= 0) return;
    const i = (y * buf.width + x) * 4, d = buf.data;
    if (a >= 255) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; return; }
    const af = a / 255, ia = 1 - af;
    d[i] = Math.round(rgb[0] * af + d[i] * ia);
    d[i + 1] = Math.round(rgb[1] * af + d[i + 1] * ia);
    d[i + 2] = Math.round(rgb[2] * af + d[i + 2] * ia);
    d[i + 3] = Math.max(d[i + 3], Math.round(a + d[i + 3] * ia));
  }

  function clearPx(buf, x, y) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return;
    buf.data[(y * buf.width + x) * 4 + 3] = 0;
  }

  function fillRect(buf, x, y, w, h, rgb, a) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setPx(buf, xx, yy, rgb, a);
  }

  function fillEllipse(buf, cx, cy, rx, ry, rgb, a) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) setPx(buf, x, y, rgb, a);
      }
  }

  function clearEllipse(buf, cx, cy, rx, ry) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) clearPx(buf, x, y);
      }
  }

  function recolor(buf, cx, cy, rx, ry, from, to) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        const i = (y * buf.width + x) * 4, d = buf.data;
        if (d[i + 3] > 0 && Math.abs(d[i] - from[0]) < 12 && Math.abs(d[i + 1] - from[1]) < 12 && Math.abs(d[i + 2] - from[2]) < 12)
          setPx(buf, x, y, to, 255);
      }
  }

  function addOutline(buf, rgb, four) {
    const w = buf.width, h = buf.height, d = buf.data;
    const a = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) a[p] = d[p * 4 + 3] > 0 ? 1 : 0;
    const N = four
      ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
      : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (a[y * w + x]) continue;
      for (const [dx, dy] of N) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && a[ny * w + nx]) { setPx(buf, x, y, rgb, 255); break; }
      }
    }
  }

  // ---- palettes ----
  const PALETTES = {
    red: {
      coat: [233, 158, 86], coatSh: [212, 128, 62],
      cream: [250, 233, 206], creamSh: [231, 208, 176],
      dark: [60, 44, 34], outline: [60, 44, 34],
      accent: [235, 95, 82],
    },
    cream: {
      coat: [240, 218, 180], coatSh: [221, 193, 150],
      cream: [253, 245, 230], creamSh: [236, 222, 198],
      dark: [98, 74, 56], outline: [120, 92, 68],
      accent: [220, 110, 100],
    },
    blacktan: {
      coat: [76, 66, 60], coatSh: [52, 45, 40],
      cream: [240, 226, 202], creamSh: [216, 198, 168],
      dark: [30, 26, 24], outline: [38, 31, 27],
      accent: [220, 100, 90],
    },
  };

  const WHITE   = [255, 255, 255];
  const SPARKLE = [255, 220, 60];
  const HEART   = [230, 60, 80];

  // ---- tail: compact Shiba curl — tight oval sitting on the rump ----
  function drawTail(buf, P, dy) {
    dy = dy || 0;
    // Arc rises from rump, peaks mid-height, tip hooks BACK TOWARD the body
    [[9, 21, 2.0], [7, 19, 2.1], [6, 17, 2.1], [7, 14, 2.0],
     [9, 13, 1.9], [11, 14, 1.7], [12, 16, 1.5], [11, 18, 1.3]]
      .forEach(([x, y, r]) => fillEllipse(buf, x, y + dy, r, r, P.coat));
    fillEllipse(buf, 12, 14 + dy, 1.0, 1.0, P.cream);  // cream tip at curl hook
    clearEllipse(buf, 8.5, 17 + dy, 1.3, 1.3);          // curl hole
  }

  // ---- face: front-facing; yOffset shifts all features for loaf ----
  function drawFace(buf, P, opts) {
    opts = opts || {};
    const oy = opts.yOffset || 0;
    const expr = opts.expr || 'idle';
    const blink = !!opts.blink;

    // Mayu (eyebrow) spots
    fillRect(buf, 15, 6 + oy, 2, 1, P.cream);
    fillRect(buf, 24, 6 + oy, 2, 1, P.cream);

    // Eyes
    if (blink) {
      fillRect(buf, 16, 9 + oy, 2, 1, P.dark);
      fillRect(buf, 23, 9 + oy, 2, 1, P.dark);
    } else if (expr === 'happy' || expr === 'celebrating') {
      setPx(buf, 15, 9 + oy, P.dark); setPx(buf, 16, 8 + oy, P.dark); setPx(buf, 17, 8 + oy, P.dark); setPx(buf, 18, 9 + oy, P.dark);
      setPx(buf, 22, 9 + oy, P.dark); setPx(buf, 23, 8 + oy, P.dark); setPx(buf, 24, 8 + oy, P.dark); setPx(buf, 25, 9 + oy, P.dark);
    } else if (expr === 'love') {
      // Tiny pixel hearts for eyes (left heart)
      [[16,8],[17,8],[15,8],[18,8],[16,9],[17,9],[16,10],[17,10]].forEach(([x,y]) => setPx(buf, x, y+oy, HEART));
      // Right heart
      [[23,8],[24,8],[22,8],[25,8],[23,9],[24,9],[23,10],[24,10]].forEach(([x,y]) => setPx(buf, x, y+oy, HEART));
    } else if (expr === 'focused') {
      fillRect(buf, 16, 8 + oy, 2, 1, P.dark); setPx(buf, 16, 8 + oy, WHITE, 210);
      fillRect(buf, 23, 8 + oy, 2, 1, P.dark); setPx(buf, 23, 8 + oy, WHITE, 210);
    } else if (expr === 'sleepy') {
      fillRect(buf, 16, 9 + oy, 2, 1, P.dark); setPx(buf, 15, 8 + oy, P.dark); setPx(buf, 18, 8 + oy, P.dark);
      fillRect(buf, 23, 9 + oy, 2, 1, P.dark); setPx(buf, 22, 8 + oy, P.dark); setPx(buf, 25, 8 + oy, P.dark);
    } else {
      // idle — round open eyes + glint
      fillRect(buf, 16, 8 + oy, 2, 2, P.dark); setPx(buf, 16, 8 + oy, WHITE, 210);
      fillRect(buf, 23, 8 + oy, 2, 2, P.dark); setPx(buf, 23, 8 + oy, WHITE, 210);
    }

    // Nose
    fillRect(buf, 19, 11 + oy, 3, 1, P.dark);
    setPx(buf, 20, 12 + oy, P.dark);

    // Mouth
    if (expr === 'celebrating') {
      setPx(buf, 19, 13 + oy, P.dark); setPx(buf, 20, 13 + oy, P.dark); setPx(buf, 21, 13 + oy, P.dark);
      setPx(buf, 19, 14 + oy, P.accent); setPx(buf, 20, 14 + oy, P.accent); setPx(buf, 21, 14 + oy, P.accent);
    } else if (expr === 'sleepy') {
      fillRect(buf, 19, 13 + oy, 3, 1, P.dark);
    } else {
      setPx(buf, 19, 13 + oy, P.dark);
      setPx(buf, 21, 13 + oy, P.dark);
    }

    // Blush (accent) on happy / celebrating / love
    if (expr === 'happy' || expr === 'celebrating' || expr === 'love') {
      setPx(buf, 14, 11 + oy, P.accent, 170); setPx(buf, 13, 12 + oy, P.accent, 120);
      setPx(buf, 26, 11 + oy, P.accent, 170); setPx(buf, 27, 12 + oy, P.accent, 120);
    }
  }

  // ---- shared head drawing (front-facing, big chibi head) ----
  function drawHead(buf, P) {
    fillEllipse(buf, 20, 10, 7.5, 7.5, P.coat);

    // Ears — explicit rows for clean pointy triangles
    [[1, 25, 26], [2, 25, 26], [3, 24, 26], [4, 24, 26], [5, 23, 26], [6, 23, 26], [7, 22, 26], [8, 22, 26]]
      .forEach(([y, a, b]) => { fillRect(buf, a, y, b - a + 1, 1, P.coat); fillRect(buf, 40 - b, y, b - a + 1, 1, P.coat); });

    // Muzzle — slightly elongated forward to hint at snout
    fillEllipse(buf, 20, 13, 5.5, 3.2, P.cream);
  }

  // ---- POSE: stand ----
  function drawStand(buf, P, opts) {
    opts = opts || {};

    drawTail(buf, P);

    // Body — rounder, chunkier, bigger haunches
    fillEllipse(buf, 9, 21, 5.5, 5.5, P.coat);    // rear haunch
    fillEllipse(buf, 14, 21, 7.5, 5.5, P.coat);   // body barrel
    fillEllipse(buf, 19, 23, 4.5, 4.5, P.coat);   // chest/front fill
    fillEllipse(buf, 19, 18, 4.5, 2.5, P.coat);   // neck — closes gap to head

    // Cream chest bib (pushed right to touch front outline) + underbelly
    recolor(buf, 21, 23, 4, 4.5, P.coat, P.cream);
    recolor(buf, 13, 26.5, 5, 1.5, P.coat, P.cream);

    // Legs — short and stubby (body is big so only tips show)
    const leg = (x, near) => {
      const w = near ? 2 : 1, top = near ? 23 : 24;
      fillRect(buf, x, top, w, 29 - top, near ? P.coat : P.coatSh);
      fillRect(buf, x, 27, w, 2, near ? P.cream : P.creamSh);
    };
    leg(10, false); leg(8, true);    // rear pair
    leg(18, false); leg(16, true);   // front pair

    drawHead(buf, P);
    addOutline(buf, P.outline, true);
    drawFace(buf, P, opts);

    if (opts.sparkle !== undefined) {
      const spots = opts.sparkle === 0 ? [[4, 6], [28, 7], [5, 24]] : [[28, 5], [3, 10], [27, 24]];
      for (const [x, y] of spots) {
        setPx(buf, x, y, SPARKLE); setPx(buf, x - 1, y, SPARKLE); setPx(buf, x + 1, y, SPARKLE);
        setPx(buf, x, y - 1, SPARKLE); setPx(buf, x, y + 1, SPARKLE);
      }
    }
    if (opts.z !== undefined) {
      const zx = 26, zy = 2 - (opts.z % 2);
      fillRect(buf, zx, zy, 3, 1, P.dark); setPx(buf, zx + 1, zy + 1, P.dark); fillRect(buf, zx, zy + 2, 3, 1, P.dark);
    }
    if (opts.heart !== undefined) {
      const hx = 29, hy = 1 + (opts.heart % 2);
      setPx(buf, hx, hy + 1, HEART); setPx(buf, hx - 1, hy, HEART); setPx(buf, hx + 1, hy, HEART);
      setPx(buf, hx, hy + 2, HEART); setPx(buf, hx - 1, hy + 1, HEART); setPx(buf, hx + 1, hy + 1, HEART);
    }
  }

  // ---- POSE: walk — 4 frames with alternating lifted leg pairs ----
  function drawWalk(buf, P, frame, opts) {
    opts = opts || {};

    drawTail(buf, P);

    // Same body as stand
    fillEllipse(buf, 9, 21, 5.5, 5.5, P.coat);
    fillEllipse(buf, 14, 21, 7.5, 5.5, P.coat);
    fillEllipse(buf, 19, 23, 4.5, 4.5, P.coat);
    fillEllipse(buf, 19, 18, 4.5, 2.5, P.coat);   // neck
    recolor(buf, 21, 23, 4, 4.5, P.coat, P.cream);
    recolor(buf, 13, 26.5, 5, 1.5, P.coat, P.cream);

    // Diagonal leg pairs alternate:
    //   frame 0 → near-front + far-rear lifted
    //   frame 2 → far-front + near-rear lifted
    //   frames 1, 3 → all grounded
    function drawLeg(x, near, lifted) {
      const w = near ? 2 : 1;
      const top = (near ? 23 : 24) + (lifted ? 2 : 0);
      fillRect(buf, x, top, w, 29 - top, near ? P.coat : P.coatSh);
      if (!lifted) fillRect(buf, x, 27, w, 2, near ? P.cream : P.creamSh);
    }

    const pairA = frame === 0;
    const pairB = frame === 2;
    drawLeg(10, false, pairA);   // far-rear
    drawLeg(8,  true,  pairB);   // near-rear
    drawLeg(18, false, pairB);   // far-front
    drawLeg(16, true,  pairA);   // near-front

    drawHead(buf, P);
    addOutline(buf, P.outline, true);
    drawFace(buf, P, { expr: opts.expr || 'idle', blink: opts.blink });
  }

  // ---- POSE: loaf — wide flat body, front paws peeking out, head lower ----
  function drawLoaf(buf, P, opts) {
    opts = opts || {};

    // Tail sits lower since body is down
    drawTail(buf, P, 2);

    // Wide flat loaf body
    fillEllipse(buf, 14, 24, 9.5, 4.5, P.coat);
    fillEllipse(buf, 19, 22, 4.5, 4, P.coat);    // chest bulge
    recolor(buf, 21, 23, 4, 4, P.coat, P.cream);
    recolor(buf, 13, 27, 5, 1.5, P.coat, P.cream);

    // Front paws peeking out
    fillRect(buf, 13, 27, 2, 3, P.coat); fillRect(buf, 13, 28, 2, 2, P.cream);
    fillRect(buf, 17, 27, 2, 3, P.coat); fillRect(buf, 17, 28, 2, 2, P.cream);

    // Head — same front-facing but shifted down to sit on the body
    fillEllipse(buf, 20, 14, 7.5, 7.5, P.coat);
    [[4, 25, 26], [5, 25, 26], [6, 24, 26], [7, 24, 26], [8, 23, 26], [9, 23, 26], [10, 22, 26], [11, 22, 26]]
      .forEach(([y, a, b]) => { fillRect(buf, a, y, b - a + 1, 1, P.coat); fillRect(buf, 40 - b, y, b - a + 1, 1, P.coat); });
    fillEllipse(buf, 20, 17, 5.5, 3.2, P.cream);  // muzzle

    addOutline(buf, P.outline, true);
    drawFace(buf, P, { expr: opts.expr || 'sleepy', blink: opts.blink, yOffset: 4 });

    if (opts.z !== undefined) {
      const zx = 26, zy = 4 - (opts.z % 2);
      fillRect(buf, zx, zy, 3, 1, P.dark); setPx(buf, zx + 1, zy + 1, P.dark); fillRect(buf, zx, zy + 2, 3, 1, P.dark);
    }
  }

  const POSES = { stand: drawStand, walk: drawWalk, loaf: drawLoaf };

  function renderTo(buf, preset) {
    const P = PALETTES[preset.pal];
    if (preset.pose === 'walk') {
      drawWalk(buf, P, preset.walkFrame || 0, { expr: preset.expr, blink: preset.blink });
    } else if (preset.pose === 'loaf') {
      drawLoaf(buf, P, { expr: preset.expr || 'sleepy', blink: preset.blink, z: preset.z });
    } else {
      drawStand(buf, P, {
        expr: preset.expr || 'idle',
        blink: preset.blink,
        sparkle: preset.sparkle,
        z: preset.z,
        heart: preset.heart,
      });
    }
  }

  const PRESETS = [
    // Stand — 3 coats
    { id: 'A', name: 'Stand · Classic Red',    pose: 'stand', pal: 'red',      expr: 'idle',        note: 'orange + cream · dark outline' },
    { id: 'B', name: 'Stand · Cream',          pose: 'stand', pal: 'cream',    expr: 'idle',        note: 'pale coat · soft outline' },
    { id: 'C', name: 'Stand · Black & Tan',    pose: 'stand', pal: 'blacktan', expr: 'idle',        note: 'charcoal · cream markings' },
    // Expressions (red coat)
    { id: 'D', name: 'Happy',                  pose: 'stand', pal: 'red',      expr: 'happy',       note: '^^ eyes · blush' },
    { id: 'E', name: 'Celebrating',            pose: 'stand', pal: 'red',      expr: 'celebrating', note: 'sparkles + tongue' },
    { id: 'F', name: 'Sleepy',                 pose: 'stand', pal: 'red',      expr: 'sleepy',      note: 'half-eyes + z' },
    { id: 'G', name: 'Focused',                pose: 'stand', pal: 'red',      expr: 'focused',     note: 'narrow eyes · working' },
    { id: 'H', name: 'Love',                   pose: 'stand', pal: 'red',      expr: 'love',        note: 'heart eyes · blush' },
    // Walk — 4 frames
    { id: 'W0', name: 'Walk 0',  pose: 'walk', pal: 'red', walkFrame: 0, expr: 'idle', note: 'diagonal A lifted' },
    { id: 'W1', name: 'Walk 1',  pose: 'walk', pal: 'red', walkFrame: 1, expr: 'idle', note: 'grounded' },
    { id: 'W2', name: 'Walk 2',  pose: 'walk', pal: 'red', walkFrame: 2, expr: 'idle', note: 'diagonal B lifted' },
    { id: 'W3', name: 'Walk 3',  pose: 'walk', pal: 'red', walkFrame: 3, expr: 'idle', note: 'grounded' },
    // Loaf — 3 coats
    { id: 'L0', name: 'Loaf · Red',      pose: 'loaf', pal: 'red',      expr: 'sleepy', note: 'compact loaf + z' },
    { id: 'L1', name: 'Loaf · Cream',    pose: 'loaf', pal: 'cream',    expr: 'sleepy', note: 'compact loaf + z' },
    { id: 'L2', name: 'Loaf · Black&Tan',pose: 'loaf', pal: 'blacktan', expr: 'sleepy', note: 'compact loaf + z' },
  ];

  const API = { SIZE, Buf, renderTo, PRESETS, PALETTES, POSES, addOutline };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.SpriteCore = API;
})(typeof window !== 'undefined' ? window : null);
