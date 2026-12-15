/* Pure pixel filters, shared by the worker, thumbnails, and Node regression tests. */
(function (root) {
  'use strict';
  const styles = ['oil', 'watercolor', 'sketch', 'manga', 'illustration', 'paper', 'stitch', 'mosaic', 'pixel', 'impressionist', 'charcoal', 'inkwash', 'linocut', 'stainedglass', 'risograph', 'lowpoly', 'chalk', 'popart', 'cyanotype', 'vintage'];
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
    const smooth = ['watercolor', 'sketch', 'manga', 'illustration', 'paper', 'impressionist', 'charcoal', 'inkwash', 'linocut', 'risograph', 'chalk', 'popart', 'cyanotype'].includes(style) ? blur(data, width, height, radius) : null;
    const mangaHatchSize = Math.max(4, Math.round(7 * scale));
    const counts = new Uint16Array(16), sums = new Float32Array(48);
    const tile = Math.max(5, Math.round(9 * scale));
    const mosaicTile = Math.max(7, Math.round(14 * scale));
    const pixelSize = Math.max(4, Math.round(8 * scale));
    const brushSize = Math.max(5, Math.round(11 * scale));
    const glassTile = Math.max(8, Math.round(16 * scale));
    const facetSize = Math.max(8, Math.round(18 * scale));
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
        } else if (style === 'manga') {
          const left = (y * width + clamp(x - radius, 0, width - 1)) * 4;
          const right = (y * width + clamp(x + radius, 0, width - 1)) * 4;
          const above = (clamp(y - radius, 0, height - 1) * width + x) * 4;
          const below = (clamp(y + radius, 0, height - 1) * width + x) * 4;
          const edge = Math.abs(luminance(smooth, right) - luminance(smooth, left))
            + Math.abs(luminance(smooth, below) - luminance(smooth, above));
          const gray = luminance(smooth, i);
          const ink = clamp((edge - 24) / 72, 0, .88);
          const hatch = gray < 142
            && ((x + y) % mangaHatchSize === 0 || (x - y + width * 2) % mangaHatchSize === 0);
          const shade = hatch ? .72 : 1;
          const red = Math.round((smooth[i] * .72 + data[i] * .28) / 24) * 24;
          const green = Math.round((smooth[i + 1] * .72 + data[i + 1] * .28) / 24) * 24;
          const blue = Math.round((smooth[i + 2] * .72 + data[i + 2] * .28) / 24) * 24;
          r = (gray + (red - gray) * 1.12) * shade * (1 - ink) + 24 * ink + grain * .5;
          g = (gray + (green - gray) * 1.12) * shade * (1 - ink) + 23 * ink + grain * .5;
          b = (gray + (blue - gray) * 1.12) * shade * (1 - ink) + 28 * ink + grain * .5;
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
        } else if (style === 'pixel') {
          const sx = clamp(Math.floor(x / pixelSize) * pixelSize + Math.floor(pixelSize / 2), 0, width - 1);
          const sy = clamp(Math.floor(y / pixelSize) * pixelSize + Math.floor(pixelSize / 2), 0, height - 1);
          const j = (sy * width + sx) * 4;
          r = Math.round(data[j] / 32) * 32 + grain * .2;
          g = Math.round(data[j + 1] / 32) * 32 + grain * .2;
          b = Math.round(data[j + 2] / 32) * 32 + grain * .2;
        } else if (style === 'impressionist') {
          const brushColumn = Math.floor(x / brushSize), brushRow = Math.floor(y / brushSize);
          const vertical = (brushColumn + brushRow) % 2 === 0;
          const sx = vertical ? clamp(brushColumn * brushSize + Math.floor(brushSize / 2), 0, width - 1) : x;
          const sy = vertical ? y : clamp(brushRow * brushSize + Math.floor(brushSize / 2), 0, height - 1);
          const j = (sy * width + sx) * 4;
          const position = vertical ? y % brushSize : x % brushSize;
          const stroke = Math.sin(position * Math.PI / brushSize) * 5 + grain * .5;
          r = Math.round((smooth[j] * .68 + data[j] * .32) / 26) * 26 + stroke;
          g = Math.round((smooth[j + 1] * .68 + data[j + 1] * .32) / 26) * 26 + stroke;
          b = Math.round((smooth[j + 2] * .68 + data[j + 2] * .32) / 26) * 26 + stroke;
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
        } else if (style === 'lowpoly') {
          const cellX = Math.floor(x / facetSize), cellY = Math.floor(y / facetSize);
          const localX = (x % facetSize) / facetSize, localY = (y % facetSize) / facetSize;
          const upper = localX + localY < 1;
          const sampleX = clamp(Math.floor((cellX + (upper ? 1 / 3 : 2 / 3)) * facetSize), 0, width - 1);
          const sampleY = clamp(Math.floor((cellY + (upper ? 1 / 3 : 2 / 3)) * facetSize), 0, height - 1);
          const j = (sampleY * width + sampleX) * 4;
          const tone = .92 + ((cellX * 7 + cellY * 11) % 5) * .035;
          r = data[j] * tone + grain * .3;
          g = data[j + 1] * tone + grain * .3;
          b = data[j + 2] * tone + grain * .3;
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
        } else if (style === 'cyanotype') {
          const gray = (.299 * smooth[i] + .587 * smooth[i + 1] + .114 * smooth[i + 2]) / 255;
          r = 12 + gray * 142 + grain * .4;
          g = 32 + gray * 180 + grain * .4;
          b = 76 + gray * 174 + grain * .4;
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
