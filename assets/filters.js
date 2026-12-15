/* Pure pixel filters, shared by the worker, thumbnails, and Node regression tests. */
(function (root) {
  'use strict';
  const styles = ['oil', 'watercolor', 'sketch', 'cartoon', 'illustration', 'paper', 'stitch', 'mosaic', 'pixel', 'impressionist'];
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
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
    const smooth = ['watercolor', 'sketch', 'cartoon', 'illustration', 'paper', 'impressionist'].includes(style) ? blur(data, width, height, radius) : null;
    const counts = new Uint16Array(16), sums = new Float32Array(48);
    const tile = Math.max(5, Math.round(9 * scale));
    const mosaicTile = Math.max(7, Math.round(14 * scale));
    const pixelSize = Math.max(4, Math.round(8 * scale));
    const brushSize = Math.max(5, Math.round(11 * scale));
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
        } else if (style === 'cartoon') {
          const j = (clamp(y + radius, 0, height - 1) * width + clamp(x + radius, 0, width - 1)) * 4;
          const edge = Math.abs(smooth[i] - smooth[j]) + Math.abs(smooth[i + 1] - smooth[j + 1]) + Math.abs(smooth[i + 2] - smooth[j + 2]);
          const outline = edge > 72 ? .24 : 1;
          r = Math.round(smooth[i] / 48) * 48 * outline;
          g = Math.round(smooth[i + 1] / 48) * 48 * outline;
          b = Math.round(smooth[i + 2] / 48) * 48 * outline;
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
