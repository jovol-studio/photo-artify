/* Pure pixel filters, shared by the worker, thumbnails, and Node regression tests. */
(function (root) {
  'use strict';
  const styles = ['kodakgold', 'kodakportra', 'kodakektar', 'kodakektachrome', 'kodakultramax', 'kodaktrix', 'fujivelvia', 'fujichrome', 'fujipro400h', 'fujisuperia', 'fujiastia', 'fujiprovia', 'cinestill800t', 'cinestill400d', 'agfavista', 'lomometropolis', 'crossprocess', 'vintage', 'oil', 'watercolor', 'sketch', 'graphite', 'fineline', 'coloredpencil', 'illustration', 'charcoal', 'inkwash', 'chalk', 'popart', 'risograph', 'paper', 'stitch', 'linocut', 'stainedglass', 'mosaic'];
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const luminance = (data, index) => .299 * data[index] + .587 * data[index + 1] + .114 * data[index + 2];
  function blur(data, width, height, radius) {
    const temp = new Float32Array(data.length);
    const out = new Uint8ClampedArray(data.length);
    for (let y = 0; y < height; y++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dx = -radius; dx <= radius; dx++) sum += data[(y * width + clamp(dx, 0, width - 1)) * 4 + c];
        for (let x = 0; x < width; x++) {
          temp[(y * width + x) * 4 + c] = sum / (radius * 2 + 1);
          sum += data[(y * width + clamp(x + radius + 1, 0, width - 1)) * 4 + c] - data[(y * width + clamp(x - radius, 0, width - 1)) * 4 + c];
        }
      }
    }
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = -radius; dy <= radius; dy++) sum += temp[(clamp(dy, 0, height - 1) * width + x) * 4 + c];
        for (let y = 0; y < height; y++) {
          out[(y * width + x) * 4 + c] = sum / (radius * 2 + 1);
          sum += temp[(clamp(y + radius + 1, 0, height - 1) * width + x) * 4 + c] - temp[(clamp(y - radius, 0, height - 1) * width + x) * 4 + c];
        }
      }
    }
    return out;
  }
  function apply(data, width, height, style, strength = 80) {
    if (!styles.includes(style)) throw new Error('Unknown style');
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length !== width * height * 4) throw new Error('Invalid image dimensions');
    const out = new Uint8ClampedArray(data.length);
    const amount = clamp(strength, 0, 100) / 100;
    if (!amount) return new Uint8ClampedArray(data);
    const scale = Math.max(width, height) / 900;
    const radius = clamp(Math.round(scale * 3), 1, 8);
    const smooth = ['watercolor', 'sketch', 'graphite', 'fineline', 'coloredpencil', 'illustration', 'paper', 'charcoal', 'inkwash', 'linocut', 'risograph', 'chalk', 'popart'].includes(style) ? blur(data, width, height, radius) : null;
    const pencilHatchSize = Math.max(4, Math.round(6 * scale));
    const counts = new Uint16Array(16), sums = new Float32Array(48);
    const tile = Math.max(5, Math.round(9 * scale));
    const mosaicTile = Math.max(7, Math.round(14 * scale));
    const glassTile = Math.max(8, Math.round(16 * scale));
    const hatchSize = Math.max(4, Math.round(7 * scale));
    const popDotSize = Math.max(4, Math.round(7 * scale));
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        let r = data[i], g = data[i + 1], b = data[i + 2];
        const grain = (((x * 37 + y * 57 + x * y * 13) % 19) - 9) * .65;
        if (style === 'oil') {
          counts.fill(0); sums.fill(0);
          // A fixed 5 × 5 sampling kernel keeps high-resolution exports bounded.
          const step = Math.max(1, Math.round(scale * 2));
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const j = (clamp(y + dy * step, 0, height - 1) * width + clamp(x + dx * step, 0, width - 1)) * 4;
            const bin = Math.min(15, Math.floor((data[j] + data[j + 1] + data[j + 2]) / 48));
            counts[bin]++; for (let c = 0; c < 3; c++) sums[bin * 3 + c] += data[j + c];
          }
          let bin = 0; for (let k = 1; k < 16; k++) if (counts[k] > counts[bin]) bin = k;
          r = sums[bin * 3] / counts[bin] + grain * .3; g = sums[bin * 3 + 1] / counts[bin] + grain * .3; b = sums[bin * 3 + 2] / counts[bin] + grain * .3;
        } else if (style === 'sketch') {
          const gray = .299 * r + .587 * g + .114 * b;
          const soft = .299 * smooth[i] + .587 * smooth[i + 1] + .114 * smooth[i + 2];
          const pencil = Math.min(255, gray * 255 / Math.max(1, soft));
          r = pencil * .98 + grain; g = pencil * .97 + grain; b = pencil * .94 + grain;
        } else if (style === 'graphite') {
          const gray = luminance(data, i);
          const soft = luminance(smooth, i);
          const edge = Math.abs(gray - soft);
          const tone = clamp(248 - (255 - gray) * .94 - edge * .3 + grain * .8, 0, 255);
          r = tone;
          g = tone;
          b = tone;
        } else if (style === 'fineline') {
          const left = (y * width + clamp(x - radius, 0, width - 1)) * 4;
          const right = (y * width + clamp(x + radius, 0, width - 1)) * 4;
          const above = (clamp(y - radius, 0, height - 1) * width + x) * 4;
          const below = (clamp(y + radius, 0, height - 1) * width + x) * 4;
          const edge = Math.abs(luminance(smooth, right) - luminance(smooth, left))
            + Math.abs(luminance(smooth, below) - luminance(smooth, above));
          const gray = luminance(smooth, i);
          const line = clamp((edge - 12) / 58, 0, 1);
          const shade = clamp((205 - gray) / 205, 0, .28);
          const tone = clamp(252 - line * 224 - shade * 42 + grain * .2, 0, 255);
          r = tone;
          g = tone;
          b = tone;
        } else if (style === 'coloredpencil') {
          const gray = luminance(smooth, i);
          const tooth = (((x * 17 + y * 31 + x * y * 3) % 23) - 11) * .55;
          const hatch = gray < 175 && (x + y * 2) % pencilHatchSize === 0 ? -7 : 0;
          r = (smooth[i] * .76 + data[i] * .24) * .9 + 25 + grain * 1.2 + tooth + hatch;
          g = (smooth[i + 1] * .76 + data[i + 1] * .24) * .9 + 23 + grain * 1.2 + tooth + hatch;
          b = (smooth[i + 2] * .76 + data[i + 2] * .24) * .9 + 18 + grain * 1.2 + tooth + hatch;
        } else if (style === 'watercolor') {
          const edge = Math.abs(r - smooth[i]) + Math.abs(g - smooth[i + 1]) + Math.abs(b - smooth[i + 2]);
          r = Math.round(smooth[i] / 20) * 20 * .9 + 25 - edge * .08 + grain;
          g = Math.round(smooth[i + 1] / 20) * 20 * .9 + 24 - edge * .08 + grain;
          b = Math.round(smooth[i + 2] / 20) * 20 * .9 + 21 - edge * .08 + grain;
        } else if (style === 'paper') {
          const j = (clamp(y + radius, 0, height - 1) * width + clamp(x + radius, 0, width - 1)) * 4;
          const edge = Math.abs(smooth[i] - smooth[j]) + Math.abs(smooth[i + 1] - smooth[j + 1]) + Math.abs(smooth[i + 2] - smooth[j + 2]);
          const shadow = edge > 65 ? 24 : 0;
          r = Math.round(smooth[i] / 51) * 51 - shadow + grain; g = Math.round(smooth[i + 1] / 51) * 51 - shadow + grain; b = Math.round(smooth[i + 2] / 51) * 51 - shadow + grain;
        } else if (style === 'stitch') {
          const tx = Math.floor(x / tile) * tile, ty = Math.floor(y / tile) * tile;
          const j = (Math.min(height - 1, ty + Math.floor(tile / 2)) * width + Math.min(width - 1, tx + Math.floor(tile / 2))) * 4;
          const u = x % tile, v = y % tile;
          const thread = Math.min(Math.abs(u - v), Math.abs(u + v - tile + 1)) <= Math.max(1, tile * .16);
          r = thread ? data[j] + grain : 239 + grain; g = thread ? data[j + 1] + grain : 232 + grain; b = thread ? data[j + 2] + grain : 219 + grain;
        } else if (style === 'illustration') {
          const j = (clamp(y + radius, 0, height - 1) * width + clamp(x + radius, 0, width - 1)) * 4;
          const edge = Math.abs(smooth[i] - smooth[j]) + Math.abs(smooth[i + 1] - smooth[j + 1]) + Math.abs(smooth[i + 2] - smooth[j + 2]);
          const ink = edge > 105 ? .38 : 1;
          r = Math.round((smooth[i] * .7 + data[i] * .3) / 28) * 28 * ink + grain * .4;
          g = Math.round((smooth[i + 1] * .7 + data[i + 1] * .3) / 28) * 28 * ink + grain * .4;
          b = Math.round((smooth[i + 2] * .7 + data[i + 2] * .3) / 28) * 28 * ink + grain * .4;
        } else if (style === 'mosaic') {
          const row = Math.floor(y / mosaicTile);
          const shift = row % 2 ? Math.floor(mosaicTile / 2) : 0;
          const column = Math.floor((x - shift) / mosaicTile);
          const cellX = x - (column * mosaicTile + shift);
          const cellY = y - row * mosaicTile;
          const sx = clamp(column * mosaicTile + shift + Math.floor(mosaicTile / 2), 0, width - 1);
          const sy = clamp(row * mosaicTile + Math.floor(mosaicTile / 2), 0, height - 1);
          const j = (sy * width + sx) * 4;
          const edgeWidth = Math.max(1, mosaicTile * .09);
          const grout = Math.min(cellX, mosaicTile - 1 - cellX, cellY, mosaicTile - 1 - cellY) < edgeWidth;
          const bevel = 1.04 - Math.hypot(cellX / mosaicTile - .5, cellY / mosaicTile - .5) * .18;
          const shade = grout ? .42 : bevel;
          r = data[j] * shade + grain;
          g = data[j + 1] * shade + grain;
          b = data[j + 2] * shade + grain;
        } else if (style === 'charcoal') {
          const gray = .299 * r + .587 * g + .114 * b;
          const soft = .299 * smooth[i] + .587 * smooth[i + 1] + .114 * smooth[i + 2];
          const edge = Math.abs(gray - soft);
          const hatch = gray < 165 && ((x + y) % hatchSize === 0 || (x - y + width * 2) % hatchSize === 0) ? 34 : 0;
          const tone = clamp(246 - (255 - gray) * 1.16 + edge * .25 + grain * 1.4 - hatch, 0, 255);
          r = tone; g = tone * .99; b = tone * .96;
        } else if (style === 'inkwash') {
          const gray = .299 * smooth[i] + .587 * smooth[i + 1] + .114 * smooth[i + 2];
          const ink = Math.pow(1 - gray / 255, 1.35);
          const wash = 246 - ink * 224 + grain * 1.25;
          r = wash + 8; g = wash + 5; b = wash - 1;
        } else if (style === 'linocut') {
          const gray = .299 * smooth[i] + .587 * smooth[i + 1] + .114 * smooth[i + 2];
          const j = (clamp(y + radius, 0, height - 1) * width + clamp(x + radius, 0, width - 1)) * 4;
          const edge = Math.abs(smooth[i] - smooth[j]) + Math.abs(smooth[i + 1] - smooth[j + 1]) + Math.abs(smooth[i + 2] - smooth[j + 2]);
          const hatch = gray < 180 && ((x + y) % hatchSize === 0 || (x - y + width * 2) % hatchSize === 0);
          const level = edge > 82 || hatch || gray < 88 ? 2 : gray < 170 ? 1 : 0;
          const palette = [[246, 224, 184], [171, 91, 65], [48, 39, 49]][level];
          r = palette[0] + grain; g = palette[1] + grain; b = palette[2] + grain;
        } else if (style === 'stainedglass') {
          const row = Math.floor(y / glassTile);
          const shift = row % 2 ? Math.floor(glassTile / 2) : 0;
          const column = Math.floor((x - shift) / glassTile);
          const cellX = x - (column * glassTile + shift);
          const cellY = y - row * glassTile;
          const sx = clamp(column * glassTile + shift + Math.floor(glassTile / 2), 0, width - 1);
          const sy = clamp(row * glassTile + Math.floor(glassTile / 2), 0, height - 1);
          const j = (sy * width + sx) * 4;
          const lead = Math.min(cellX, glassTile - 1 - cellX, cellY, glassTile - 1 - cellY) < Math.max(1, glassTile * .12);
          const gray = .299 * data[j] + .587 * data[j + 1] + .114 * data[j + 2];
          const shade = lead ? .16 : .96;
          r = (gray + (Math.round(data[j] / 48) * 48 - gray) * 1.35) * shade + grain;
          g = (gray + (Math.round(data[j + 1] / 48) * 48 - gray) * 1.35) * shade + grain;
          b = (gray + (Math.round(data[j + 2] / 48) * 48 - gray) * 1.35) * shade + grain;
        } else if (style === 'risograph') {
          const redX = clamp(x - radius, 0, width - 1), blueX = clamp(x + radius, 0, width - 1);
          const redIndex = (y * width + redX) * 4, blueIndex = (y * width + blueX) * 4;
          r = Math.round(data[redIndex] / 64) * 64 + grain;
          g = Math.round(smooth[i + 1] / 64) * 64 + grain;
          b = Math.round(data[blueIndex + 2] / 64) * 64 + grain;
        } else if (style === 'chalk') {
          const texture = ((x * 13 + y * 7 + x * y) % 17 - 8) * .8;
          r = smooth[i] * .82 + 42 + grain * 1.4 + texture;
          g = smooth[i + 1] * .82 + 38 + grain * 1.4 + texture;
          b = smooth[i + 2] * .82 + 34 + grain * 1.4 + texture;
        } else if (style === 'popart') {
          const gray = .299 * smooth[i] + .587 * smooth[i + 1] + .114 * smooth[i + 2];
          const dx = (x % popDotSize) - popDotSize / 2, dy = (y % popDotSize) - popDotSize / 2;
          const dot = gray < 188 && Math.hypot(dx, dy) < popDotSize * .2;
          const shade = dot ? .42 : 1;
          r = Math.round(smooth[i] / 64) * 64 * shade;
          g = Math.round(smooth[i + 1] / 64) * 64 * shade;
          b = Math.round(smooth[i + 2] / 64) * 64 * shade;
        } else if (style === 'kodakgold') {
          const gray = luminance(data, i);
          const highlight = clamp((gray - 105) / 150, 0, 1);
          const shadow = clamp((135 - gray) / 135, 0, 1);
          r = 128 + (r - 128) * .96 + 7 + highlight * 3;
          g = 128 + (g - 128) * .94 + 3 + highlight;
          b = 128 + (b - 128) * .9 - 5 + shadow * 3;
        } else if (style === 'kodakportra') {
          const gray = luminance(data, i);
          const highlight = clamp((gray - 115) / 140, 0, 1);
          r = gray + (r - gray) * .82 + 4 + highlight * 2;
          g = gray + (g - gray) * .82 + 2 + highlight;
          b = gray + (b - gray) * .82 + 1 - highlight;
        } else if (style === 'fujivelvia') {
          const gray = luminance(data, i);
          const red = 128 + (r - 128) * 1.08 + 1;
          const green = 128 + (g - 128) * 1.12 + 2;
          const blue = 128 + (b - 128) * 1.1 + 3;
          r = gray + (red - gray) * 1.2;
          g = gray + (green - gray) * 1.2;
          b = gray + (blue - gray) * 1.2;
        } else if (style === 'fujichrome') {
          const gray = luminance(data, i);
          const shadow = clamp((130 - gray) / 130, 0, 1);
          const highlight = clamp((gray - 125) / 130, 0, 1);
          r = gray + (128 + (r - 128) * .94 - gray) * .72 + highlight * 3;
          g = gray + (128 + (g - 128) * .94 - gray) * .72 + highlight;
          b = gray + (128 + (b - 128) * .94 - gray) * .72 + 4 + shadow * 4;
        } else if (style === 'kodakektar') {
          const gray = luminance(data, i);
          r = gray + (r - gray) * 1.24 + 2;
          g = gray + (g - gray) * 1.24 + 1;
          b = gray + (b - gray) * 1.28 + 3;
        } else if (style === 'kodakektachrome') {
          const gray = luminance(data, i);
          const shadow = clamp((135 - gray) / 135, 0, 1);
          const highlight = clamp((gray - 135) / 120, 0, 1);
          r = 128 + (r - 128) * 1.05 + highlight * 2;
          g = 128 + (g - 128) * 1.04 + highlight;
          b = 128 + (b - 128) * 1.07 + 3 + shadow * 3;
        } else if (style === 'fujipro400h') {
          const gray = luminance(data, i);
          const shadow = clamp((140 - gray) / 140, 0, 1);
          const highlight = clamp((gray - 125) / 130, 0, 1);
          r = gray + (r - gray) * .78 + 5 + highlight * 2;
          g = gray + (g - gray) * .78 + 6 + shadow;
          b = gray + (b - gray) * .8 + 8 + highlight;
        } else if (style === 'fujisuperia') {
          const gray = luminance(data, i);
          const shadow = clamp((140 - gray) / 140, 0, 1);
          r = gray + (r - gray) * .94 + 3;
          g = gray + (g - gray) * 1.02 + 3 + shadow * 2;
          b = gray + (b - gray) * 1.02 + 1 + shadow;
        } else if (style === 'cinestill800t') {
          const gray = luminance(data, i);
          const shadow = clamp((145 - gray) / 145, 0, 1);
          const highlight = clamp((gray - 125) / 130, 0, 1);
          r = 128 + (r - 128) * 1.04 + highlight * 9 - shadow * 3;
          g = 128 + (g - 128) * 1.02 + highlight * 2;
          b = 128 + (b - 128) * 1.1 + shadow * 8 - highlight * 2;
        } else if (style === 'kodakultramax') {
          const gray = luminance(data, i);
          const red = 128 + (r - 128) * 1.08 + 4;
          const green = 128 + (g - 128) * 1.05 + 2;
          const blue = 128 + (b - 128) * 1.02 - 1;
          r = gray + (red - gray) * 1.12;
          g = gray + (green - gray) * 1.12;
          b = gray + (blue - gray) * 1.12;
        } else if (style === 'kodaktrix') {
          const gray = luminance(data, i);
          const tone = clamp(128 + (gray - 128) * 1.22 + grain * 1.4, 0, 255);
          r = tone;
          g = tone;
          b = tone;
        } else if (style === 'fujiastia') {
          const gray = luminance(data, i);
          const highlight = clamp((gray - 120) / 135, 0, 1);
          r = 128 + (r - 128) * .94 + 4 + highlight * 2;
          g = 128 + (g - 128) * .9 + 5 + highlight;
          b = 128 + (b - 128) * .92 + 7;
        } else if (style === 'fujiprovia') {
          const gray = luminance(data, i);
          const shadow = clamp((128 - gray) / 128, 0, 1);
          r = gray + (r - gray) * 1.06 + 1;
          g = gray + (g - gray) * 1.06 + 1;
          b = gray + (b - gray) * 1.08 + 2 + shadow;
        } else if (style === 'cinestill400d') {
          const gray = luminance(data, i);
          const highlight = clamp((gray - 120) / 135, 0, 1);
          r = gray + (r - gray) * .92 + 5 + highlight * 3;
          g = gray + (g - gray) * .92 + 3 + highlight;
          b = gray + (b - gray) * .9 + 1;
        } else if (style === 'agfavista') {
          const gray = luminance(data, i);
          const shadow = clamp((140 - gray) / 140, 0, 1);
          r = gray + (r - gray) * .96 + 5 + shadow;
          g = gray + (g - gray) * 1.02 + 3 + shadow * 2;
          b = gray + (b - gray) * .9 - 2;
        } else if (style === 'lomometropolis') {
          const gray = luminance(data, i);
          const shadow = clamp((140 - gray) / 140, 0, 1);
          r = gray + (128 + (r - 128) * 1.16 - gray) * .7 - shadow * 3;
          g = gray + (128 + (g - 128) * 1.18 - gray) * .7 + shadow * 2;
          b = gray + (128 + (b - 128) * 1.2 - gray) * .7 + 4 + shadow * 5;
        } else if (style === 'crossprocess') {
          const gray = luminance(data, i);
          const shadow = clamp((140 - gray) / 140, 0, 1);
          const highlight = clamp((gray - 120) / 135, 0, 1);
          r = 128 + (r - 128) * 1.1 + highlight * 8 - shadow * 3;
          g = 128 + (g - 128) * 1.08 + shadow * 5 - highlight * 2;
          b = 128 + (b - 128) * 1.1 + shadow * 7 - highlight * 4;
        } else if (style === 'vintage') {
          const vignette = 1 - .22 * (((x / width - .5) ** 2 + (y / height - .5) ** 2) * 2);
          r = (r * .87 + g * .16 + 18) * vignette + grain;
          g = (g * .9 + b * .08 + 8) * vignette + grain;
          b = (b * .72 + r * .1 + 12) * vignette + grain;
        }
        out[i] = data[i] * (1 - amount) + clamp(r, 0, 255) * amount;
        out[i + 1] = data[i + 1] * (1 - amount) + clamp(g, 0, 255) * amount;
        out[i + 2] = data[i + 2] * (1 - amount) + clamp(b, 0, 255) * amount;
        out[i + 3] = data[i + 3];
      }
    }
    return out;
  }
  root.ArtifyFilters = { apply, styles };
  if (typeof module !== 'undefined') module.exports = root.ArtifyFilters;
})(globalThis);
