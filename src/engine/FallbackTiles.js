/**
 * Procedural offscreen-canvas fallback textures for floor, wall, door, and stairs.
 * Used automatically until custom PNG artwork is dropped into `assets/tiles/`.
 */

function createTileCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function seededNoise(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function addStoneGrain(ctx, size, seed, intensity = 14) {
  const step = 2;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const v = (seededNoise(x, y, seed) - 0.5) * 2 * intensity;
      ctx.fillStyle = v > 0 ? `rgba(255,244,224,${(v / 255).toFixed(3)})` : `rgba(0,0,0,${(-v / 255).toFixed(3)})`;
      ctx.fillRect(x, y, step, step);
    }
  }
}

function drawFlagstoneFloor(size, variant = 0) {
  const canvas = createTileCanvas(size);
  const ctx = canvas.getContext('2d');

  // Deep catacomb mortar bed
  ctx.fillStyle = '#181513';
  ctx.fillRect(0, 0, size, size);

  const half = size / 2;
  const slabs =
    variant === 2
      ? [
          [1, 1, half - 2, half - 2],
          [half + 1, 1, half - 2, half - 2],
          [1, half + 1, size - 2, half - 2],
        ]
      : [
          [1, 1, size - 2, half - 2],
          [1, half + 1, half - 2, half - 2],
          [half + 1, half + 1, half - 2, half - 2],
        ];

  const baseShades = ['#2e2925', '#332d28', '#2a2521'];
  slabs.forEach(([x, y, w, h], idx) => {
    ctx.fillStyle = baseShades[(idx + variant) % baseShades.length];
    ctx.fillRect(x, y, w, h);

    // Subtle top-left bevel highlight and bottom-right shade
    ctx.fillStyle = 'rgba(220, 198, 170, 0.08)';
    ctx.fillRect(x, y, w, 2);
    ctx.fillRect(x, y, 2, h);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillRect(x + w - 2, y, 2, h);
  });

  if (variant === 1) {
    // Weathered crack & damp moss fleck
    ctx.strokeStyle = 'rgba(10, 8, 7, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(size * 0.22, size * 0.18);
    ctx.lineTo(size * 0.44, size * 0.38);
    ctx.lineTo(size * 0.64, size * 0.34);
    ctx.lineTo(size * 0.78, size * 0.56);
    ctx.stroke();

    ctx.fillStyle = 'rgba(54, 72, 42, 0.22)';
    ctx.fillRect(size * 0.1, size * 0.62, 6, 4);
    ctx.fillRect(size * 0.68, size * 0.16, 5, 4);
  } else if (variant === 2) {
    // Scattered stone chips
    ctx.fillStyle = '#473f38';
    ctx.fillRect(size * 0.25, size * 0.72, 3, 2);
    ctx.fillRect(size * 0.34, size * 0.78, 2, 2);
    ctx.fillRect(size * 0.7, size * 0.26, 3, 3);
  }

  addStoneGrain(ctx, size, 11 + variant * 17, 13);
  return canvas;
}

function drawWallTop(size) {
  const canvas = createTileCanvas(size);
  const ctx = canvas.getContext('2d');

  // Dark slate cap
  ctx.fillStyle = '#1b1817';
  ctx.fillRect(0, 0, size, size);

  // Dressed masonry cap stones
  ctx.fillStyle = '#282320';
  ctx.fillRect(2, 2, size - 4, size - 4);

  // Inner carved border
  ctx.strokeStyle = '#3c342e';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  // Subtle cross mortar seams
  ctx.fillStyle = '#141110';
  ctx.fillRect(2, Math.floor(size * 0.5), size - 4, 2);
  ctx.fillRect(Math.floor(size * 0.5), 2, 2, Math.floor(size * 0.5));
  ctx.fillRect(Math.floor(size * 0.25), Math.floor(size * 0.5), 2, Math.floor(size * 0.5) - 2);

  addStoneGrain(ctx, size, 41, 12);
  return canvas;
}

function drawWallFront(size) {
  const canvas = createTileCanvas(size);
  const ctx = canvas.getContext('2d');

  // Top parapet cap (top 38%)
  const capH = Math.floor(size * 0.38);
  ctx.fillStyle = '#25201d';
  ctx.fillRect(0, 0, size, capH);

  // Highlight lip separating cap from brick front face
  ctx.fillStyle = '#574b41';
  ctx.fillRect(0, capH - 2, size, 2);

  // Brick face (bottom 62%)
  ctx.fillStyle = '#171412';
  ctx.fillRect(0, capH, size, size - capH);

  const brickRows = 3;
  const rowH = Math.floor((size - capH - 2) / brickRows);
  for (let r = 0; r < brickRows; r++) {
    const y = capH + 1 + r * rowH;
    const offset = r % 2 === 0 ? 0 : Math.floor(size * 0.25);
    const brickW = Math.floor(size * 0.5);

    for (let x = -offset; x < size; x += brickW) {
      const bx = Math.max(1, x + 1);
      const bw = Math.min(size - 1, x + brickW - 1) - bx;
      if (bw <= 1) continue;

      const shade = (r + Math.floor(x / brickW)) % 2 === 0 ? '#423932' : '#39312b';
      ctx.fillStyle = shade;
      ctx.fillRect(bx, y, bw, rowH - 2);

      ctx.fillStyle = 'rgba(240, 218, 190, 0.1)';
      ctx.fillRect(bx, y, bw, 1);
    }
  }

  // Ground ambient occlusion along bottom edge
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(0, size - 4, size, 4);

  addStoneGrain(ctx, size, 73, 14);
  return canvas;
}

function drawDoorHorizontal(size, isOpen) {
  const canvas = createTileCanvas(size);
  const ctx = canvas.getContext('2d');

  const frameY = Math.floor(size * 0.34);
  const frameH = Math.floor(size * 0.32);

  // Stone door jambs on left & right edges
  ctx.fillStyle = '#4a4038';
  ctx.fillRect(0, frameY - 4, 6, frameH + 8);
  ctx.fillRect(size - 6, frameY - 4, 6, frameH + 8);
  ctx.fillStyle = '#241f1c';
  ctx.fillRect(5, frameY - 4, 2, frameH + 8);
  ctx.fillRect(size - 7, frameY - 4, 2, frameH + 8);

  if (!isOpen) {
    // Heavy oak planks across passage
    ctx.fillStyle = '#5c3b20';
    ctx.fillRect(6, frameY, size - 12, frameH);

    // Plank seams
    ctx.fillStyle = '#331e0f';
    for (let x = 14; x < size - 8; x += 8) {
      ctx.fillRect(x, frameY, 1.5, frameH);
    }

    // Top oak bevel highlight
    ctx.fillStyle = 'rgba(245, 198, 138, 0.2)';
    ctx.fillRect(6, frameY, size - 12, 2);

    // Wrought-iron straps
    ctx.fillStyle = '#2c2b2e';
    ctx.fillRect(6, frameY + 3, size - 12, 3);
    ctx.fillRect(6, frameY + frameH - 6, size - 12, 3);

    // Iron studs & central ring handle
    ctx.fillStyle = '#7e7974';
    ctx.fillRect(10, frameY + 4, 2, 2);
    ctx.fillRect(size - 12, frameY + 4, 2, 2);
    ctx.fillRect(10, frameY + frameH - 5, 2, 2);
    ctx.fillRect(size - 12, frameY + frameH - 5, 2, 2);

    // Brass latch ring
    ctx.strokeStyle = '#c59b57';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(size * 0.72, frameY + frameH * 0.5, 3, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Swung-open oak leaf tucked against left jamb
    ctx.fillStyle = '#5c3b20';
    ctx.fillRect(6, 3, 9, size * 0.44);
    ctx.fillStyle = '#2c2b2e';
    ctx.fillRect(6, 7, 9, 3);
    ctx.fillRect(6, Math.floor(size * 0.34), 9, 3);
    ctx.strokeStyle = '#24140a';
    ctx.lineWidth = 1;
    ctx.strokeRect(6, 3, 9, size * 0.44);
  }

  return canvas;
}

export function rotateCanvas90(source) {
  const canvas = createTileCanvas(source.width || source.naturalWidth || 48);
  canvas.height = source.height || source.naturalHeight || 48;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(source, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
  return canvas;
}

function drawStairsDown(size) {
  const canvas = createTileCanvas(size);
  const ctx = canvas.getContext('2d');

  // Stone surround
  ctx.fillStyle = '#38302a';
  ctx.fillRect(2, 2, size - 4, size - 4);
  ctx.strokeStyle = '#6c5a48';
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  // Descending steps fading into shadow
  const steps = 6;
  const inset = 6;
  const innerW = size - inset * 2;
  const stepH = (size - inset * 2) / steps;

  for (let i = 0; i < steps; i++) {
    const shade = Math.max(12, 68 - i * 10);
    ctx.fillStyle = `rgb(${shade + 6}, ${shade}, ${shade - 4})`;
    ctx.fillRect(inset, inset + i * stepH, innerW, stepH - 1);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(inset, inset + (i + 1) * stepH - 1, innerW, 1.5);
  }

  // Faint warm torch glow at stairwell rim
  ctx.strokeStyle = 'rgba(216, 139, 58, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(inset, inset, innerW, size - inset * 2);

  return canvas;
}

export function buildFallbackTileSet(tileSize = 48) {
  const doorClosedH = drawDoorHorizontal(tileSize, false);
  const doorOpenH = drawDoorHorizontal(tileSize, true);

  return {
    floor: drawFlagstoneFloor(tileSize, 0),
    floor_alt_1: drawFlagstoneFloor(tileSize, 1),
    floor_alt_2: drawFlagstoneFloor(tileSize, 2),
    wall: drawWallTop(tileSize),
    wall_front: drawWallFront(tileSize),
    door_closed_h: doorClosedH,
    door_open_h: doorOpenH,
    door_closed_v: rotateCanvas90(doorClosedH),
    door_open_v: rotateCanvas90(doorOpenH),
    stairs_down: drawStairsDown(tileSize),
  };
}
