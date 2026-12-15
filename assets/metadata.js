/* Original-file metadata only; image export remains independent of these fields. */
(function (root) {
  'use strict';
  const tagNames = {
    0x010f: 'Make', 0x0110: 'Model', 0xa434: 'LensModel',
    0x9003: 'DateTimeOriginal', 0x9011: 'OffsetTimeOriginal',
    0x829a: 'ExposureTime', 0x829d: 'FNumber', 0x8827: 'ISO', 0x920a: 'FocalLength',
  };
  function parseTIFF(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const bounds = (offset, length) => {
      if (!Number.isSafeInteger(offset) || offset < 0 || length < 0 || offset + length > view.byteLength) throw new Error('Truncated EXIF');
    };
    bounds(0, 8);
    const order = view.getUint16(0);
    if (order !== 0x4949 && order !== 0x4d4d) throw new Error('Invalid TIFF byte order');
    const little = order === 0x4949;
    const u16 = (offset) => { bounds(offset, 2); return view.getUint16(offset, little); };
    const u32 = (offset) => { bounds(offset, 4); return view.getUint32(offset, little); };
    if (u16(2) !== 42) throw new Error('Invalid TIFF header');
    const output = {};
    const visited = new Set();
    function readIFD(offset, depth) {
      if (!offset || visited.has(offset) || depth > 1) return;
      visited.add(offset);
      const count = u16(offset);
      bounds(offset + 2, count * 12);
      let exifOffset = 0;
      for (let n = 0; n < count; n++) {
        const entry = offset + 2 + n * 12;
        const tag = u16(entry), type = u16(entry + 2), length = u32(entry + 4);
        if (tag === 0x8769 && type === 4 && length === 1) { exifOffset = u32(entry + 8); continue; }
        const name = tagNames[tag];
        if (!name) continue;
        const unit = { 2: 1, 3: 2, 4: 4, 5: 8 }[type];
        if (!unit || !length || (type !== 2 && length !== 1)) continue;
        const size = length * unit;
        const position = size <= 4 ? entry + 8 : u32(entry + 8);
        bounds(position, size);
        if (type === 2) {
          output[name] = new TextDecoder('utf-8').decode(bytes.subarray(position, position + Math.min(size, 200))).split('\0')[0];
        } else if (type === 3) output[name] = u16(position);
        else if (type === 4) output[name] = u32(position);
        else {
          const denominator = u32(position + 4);
          if (denominator) output[name] = u32(position) / denominator;
        }
      }
      if (exifOffset) readIFD(exifOffset, depth + 1);
    }
    readIFD(u32(4), 0);
    return output;
  }
  function parse(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const matches = (offset, values) => values.every((value, i) => bytes[offset + i] === value);
    const payload = (start, end) => {
      if (matches(start, [69, 120, 105, 102, 0, 0])) start += 6;
      return parseTIFF(bytes.subarray(start, end));
    };
    // JPEG: walk length-delimited segments only, stopping before compressed pixels.
    if (matches(0, [0xff, 0xd8])) {
      let offset = 2;
      while (offset < bytes.length) {
        if (bytes[offset++] !== 0xff) throw new Error('Invalid JPEG marker');
        while (bytes[offset] === 0xff) offset++;
        const marker = bytes[offset++];
        if (marker === 0xda || marker === 0xd9) return {};
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
        if (offset + 2 > bytes.length) throw new Error('Truncated JPEG');
        const length = view.getUint16(offset);
        if (length < 2 || offset + length > bytes.length) throw new Error('Invalid JPEG segment');
        if (marker === 0xe1 && length >= 8 && matches(offset + 2, [69, 120, 105, 102, 0, 0])) return payload(offset + 2, offset + length);
        offset += length;
      }
      return {};
    }
    // PNG: EXIF lives in an eXIf chunk, independent of the image data chunks.
    if (matches(0, [137, 80, 78, 71, 13, 10, 26, 10])) {
      let offset = 8;
      while (offset + 12 <= bytes.length) {
        const size = view.getUint32(offset);
        if (offset + 12 + size > bytes.length) throw new Error('Invalid PNG chunk');
        if (matches(offset + 4, [101, 88, 73, 102])) return payload(offset + 8, offset + 8 + size);
        offset += 12 + size;
      }
      return {};
    }
    // WebP: RIFF chunks include a padding byte when their payload length is odd.
    if (matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80])) {
      const end = view.getUint32(4, true) + 8;
      if (end > bytes.length) throw new Error('Truncated WebP');
      let offset = 12;
      while (offset + 8 <= end) {
        const size = view.getUint32(offset + 4, true);
        if (offset + 8 + size > end) throw new Error('Invalid WebP chunk');
        if (matches(offset, [69, 88, 73, 70])) return payload(offset + 8, offset + 8 + size);
        offset += 8 + size + (size % 2);
      }
      return {};
    }
    if (matches(0, [73, 73, 42, 0]) || matches(0, [77, 77, 0, 42])) return parseTIFF(bytes);
    return {};
  }
  const clean = (value) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200) : '';
  const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
  const decimal = (value) => String(Number(value.toFixed(2)));
  function formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${decimal(bytes / 1024)} KB`;
    return `${decimal(bytes / (1024 * 1024))} MB`;
  }
  function rows(file, exif = {}) {
    const extension = clean(file.name).split('.').pop().toUpperCase();
    const formats = { 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/heic': 'HEIC', 'image/heif': 'HEIF', 'image/tiff': 'TIFF', 'image/gif': 'GIF', 'image/avif': 'AVIF', 'image/svg+xml': 'SVG' };
    const result = [['File size', formatSize(file.size)], ['File format', formats[file.type] || clean(file.type) || extension || '—']];
    const make = clean(exif.Make), model = clean(exif.Model);
    const camera = model.toLowerCase().startsWith(make.toLowerCase()) ? model : [make, model].filter(Boolean).join(' ');
    if (camera) result.push(['Camera', camera]);
    const date = clean(exif.DateTimeOriginal);
    // EXIF dates are camera-local wall time. Never reinterpret them in the viewer's timezone.
    if (/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(date) && !date.startsWith('0000')) {
      const offset = clean(exif.OffsetTimeOriginal);
      result.push(['Date taken', date.slice(0, 10).replaceAll(':', '-') + date.slice(10) + (/^[+-]\d{2}:\d{2}$/.test(offset) ? ` ${offset}` : '')]);
    }
    const lens = clean(exif.LensModel);
    if (lens) result.push(['Lens', lens]);
    if (positive(exif.ExposureTime)) {
      const seconds = exif.ExposureTime;
      result.push(['Shutter speed', seconds < 1 ? `1/${decimal(1 / seconds)} s` : `${decimal(seconds)} s`]);
    }
    if (positive(exif.FNumber)) result.push(['Aperture', `ƒ/${decimal(exif.FNumber)}`]);
    if (positive(exif.ISO)) result.push(['ISO', String(Math.round(exif.ISO))]);
    if (positive(exif.FocalLength)) result.push(['Focal length', `${decimal(exif.FocalLength)} mm`]);
    return result;
  }
  async function read(file) {
    try {
      const exif = parse(await file.arrayBuffer());
      const details = rows(file, exif);
      return { rows: details, message: details.length > 2 ? '' : 'No camera EXIF details found in this photo.' };
    } catch (_) {
      return { rows: rows(file), message: 'Camera EXIF details are unavailable for this photo.' };
    }
  }
  root.PhotoMetadata = { rows, read, formatSize, parse };
  if (typeof module !== 'undefined') module.exports = root.PhotoMetadata;
})(globalThis);
