const { test } = require('node:test');
const assert = require('node:assert/strict');
const { apply, styles } = require('../assets/filters.js');
const width = 37, height = 23;
const original = Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) => i % 4 === 3 ? (i % 251) : (i * 17 + Math.floor(i / 148) * 31) % 256);
for (const style of styles) {
  test(`${style}: zero strength preserves input, including alpha`, () => {
    assert.deepEqual(apply(original, width, height, style, 0), original);
  });
  test(`${style}: transforms deterministically without mutating input or alpha`, () => {
    const before = original.slice();
    const output = apply(original, width, height, style, 100);
    assert.equal(output.length, original.length);
    assert.notDeepEqual(output, original);
    assert.deepEqual(original, before);
    assert.deepEqual(output, apply(original, width, height, style, 100));
    for (let i = 3; i < output.length; i += 4) assert.equal(output[i], original[i]);
  });
  test(`${style}: handles one-pixel and narrow images`, () => {
    for (const [w, h] of [[1, 1], [1, 11], [11, 1]]) {
      const input = new Uint8ClampedArray(w * h * 4).fill(255);
      assert.equal(apply(input, w, h, style).length, input.length);
    }
  });
}
test('manga filter retains color while adding illustrated contours', () => {
  const output = apply(original, width, height, 'manga', 100);
  let coloredPixels = 0;
  for (let i = 0; i < output.length; i += 4) {
    if (output[i] !== output[i + 1] || output[i + 1] !== output[i + 2]) coloredPixels++;
  }
  assert.ok(coloredPixels > 0);
});
test('invalid style and dimensions fail clearly', () => {
  assert.throws(() => apply(original, width, height, 'missing'));
  assert.throws(() => apply(original, 2, 2, 'oil'));
});
