const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rows, parse, read } = require('../assets/metadata.js');

// A minimal TIFF with an IFD0 camera and a nested ExifIFD, in either byte order.
function tiff(little = true) {
  const bytes = new Uint8Array(512), view = new DataView(bytes.buffer);
  const short = (p, n) => view.setUint16(p, n, little);
  const long = (p, n) => view.setUint32(p, n, little);
  let cursor = 240;
  bytes.set(little ? [73, 73] : [77, 77]); short(2, 42); long(4, 8);
  function entry(p, tag, type, value) {
    short(p, tag); short(p + 2, type);
    if (type === 2) {
      const string = new TextEncoder().encode(value + '\0');
      long(p + 4, string.length); long(p + 8, cursor); bytes.set(string, cursor); cursor += string.length;
    } else if (type === 5) {
      long(p + 4, 1); long(p + 8, cursor); long(cursor, value[0]); long(cursor + 4, value[1]); cursor += 8;
    } else {
      long(p + 4, 1); if (type === 3) short(p + 8, value); else long(p + 8, value);
    }
  }
  short(8, 3);
  entry(10, 0x010f, 2, 'Canon'); entry(22, 0x0110, 2, 'Canon EOS R5'); entry(34, 0x8769, 4, 64);
  short(64, 7);
  entry(66, 0x9003, 2, '2026:12:14 09:30:45');
  entry(78, 0x9011, 2, '+11:00');
  entry(90, 0x829a, 5, [1, 250]);
  entry(102, 0x829d, 5, [28, 10]);
  entry(114, 0x8827, 3, 400);
  entry(126, 0x920a, 5, [50, 1]);
  entry(138, 0xa434, 2, 'RF 50mm F1.8');
  return bytes.slice(0, cursor);
}
function container(kind, little = true) {
  const data = tiff(little);
  if (kind === 'TIFF') return data.buffer;
  if (kind === 'JPEG') {
    const output = new Uint8Array(data.length + 14); output.set([255, 216, 255, 225]);
    new DataView(output.buffer).setUint16(4, data.length + 8);
    output.set([69, 120, 105, 102, 0, 0], 6); output.set(data, 12); output.set([255, 217], output.length - 2);
    return output.buffer;
  }
  if (kind === 'PNG') {
    const output = new Uint8Array(data.length + 20); output.set([137, 80, 78, 71, 13, 10, 26, 10]);
    new DataView(output.buffer).setUint32(8, data.length);
    output.set([101, 88, 73, 102], 12); output.set(data, 16); return output.buffer;
  }
  // An odd-length preceding chunk exercises RIFF alignment.
  const output = new Uint8Array(30 + data.length + data.length % 2), view = new DataView(output.buffer);
  output.set([82, 73, 70, 70]); view.setUint32(4, output.length - 8, true); output.set([87, 69, 66, 80], 8);
  output.set([74, 85, 78, 75], 12); view.setUint32(16, 1, true);
  output.set([69, 88, 73, 70], 22); view.setUint32(26, data.length, true); output.set(data, 30);
  return output.buffer;
}
for (const kind of ['JPEG', 'PNG', 'WebP', 'TIFF']) {
  for (const little of [true, false]) test(`${kind} reads ${little ? 'little' : 'big'}-endian EXIF`, () => {
    const exif = parse(container(kind, little));
    assert.equal(exif.Model, 'Canon EOS R5'); assert.equal(exif.ExposureTime, 1 / 250);
    assert.equal(exif.FNumber, 2.8); assert.equal(exif.ISO, 400); assert.equal(exif.FocalLength, 50);
    assert.equal(exif.DateTimeOriginal, '2026:12:14 09:30:45'); assert.equal(exif.LensModel, 'RF 50mm F1.8');
  });
}
const file = {name: 'photo.jpg', type: 'image/jpeg', size: 1024 * 1024};
test('display uses camera-local date, standard exposure units and no duplicated make', () => {
  const result = Object.fromEntries(rows(file, parse(container('JPEG'))));
  assert.equal(result.Camera, 'Canon EOS R5'); assert.equal(result['File size'], '1 MB');
  assert.equal(result['Date taken'], '2026-12-14 09:30:45 +11:00');
  assert.equal(result['Shutter speed'], '1/250 s'); assert.equal(result.Aperture, 'ƒ/2.8');
  assert.equal(result['Focal length'], '50 mm');
});
test('missing metadata and invalid values do not invent camera details', () => {
  assert.equal(rows(file).length, 2);
  assert.equal(rows(file, { ExposureTime: 0, FNumber: NaN, ISO: Infinity, FocalLength: -1, DateTimeOriginal: '0000:00:00 00:00:00' }).length, 2);
});
test('metadata-free and malformed files preserve basic file details', async () => {
  const absent = await read({...file, arrayBuffer: async () => new Uint8Array([255,216,255,217]).buffer});
  assert.equal(absent.rows.length, 2); assert.match(absent.message, /No camera/);
  const broken = tiff(); new DataView(broken.buffer).setUint32(4, 0xffffffff, true);
  const bad = await read({...file, arrayBuffer: async () => broken.buffer});
  assert.equal(bad.rows.length, 2); assert.match(bad.message, /unavailable/);
});
test('truncated EXIF and hostile offsets fail safely', () => {
  assert.deepEqual(parse(tiff().slice(0, 2).buffer), {});
  for (const length of [7, 16, 80]) assert.throws(() => parse(tiff().slice(0, length).buffer));
  const invalid = tiff(); new DataView(invalid.buffer).setUint32(18, 0xfffffff0, true);
  assert.throws(() => parse(invalid.buffer));
});

for (const action of ['replace', 'reset']) test(`late metadata cannot overwrite details after ${action}`, async () => {
  const fs = require('node:fs'), vm = require('node:vm');
  const code = fs.readFileSync(require('node:path').join(__dirname, '../assets/app.js'), 'utf8');
  const loader = code.slice(code.indexOf('async function loadPhotoDetails('), code.indexOf('async function importPhoto('));
  const oldImage = {}, newImage = {}, state = { image: oldImage };
  const pending = [];
  let rendered;
  const context = {
    state, PhotoMetadata: { rows: () => [], read: () => new Promise(resolve => pending.push(resolve)) },
    renderPhotoDetails: value => { rendered = value; }, status() {}, $: () => ({ setAttribute() {} }),
  };
  vm.createContext(context); vm.runInContext(loader, context);
  const oldRead = context.loadPhotoDetails(file, oldImage);
  if (action === 'replace') {
    state.image = newImage;
    const newRead = context.loadPhotoDetails(file, newImage);
    pending[1]({ rows: [['Camera', 'New camera']], message: '' }); await newRead;
  } else { state.image = null; rendered = []; }
  pending[0]({ rows: [['Camera', 'Old camera']], message: '' }); await oldRead;
  assert.deepEqual(rendered, action === 'replace' ? [['Camera', 'New camera']] : []);
});
