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
test('pencil variants separate soft graphite, fine-line, and colored looks', () => {
  const graphite = apply(original, width, height, 'graphite', 100);
  const fineLine = apply(original, width, height, 'fineline', 100);
  const colored = apply(original, width, height, 'coloredpencil', 100);
  let coloredPixels = 0;
  for (let i = 0; i < graphite.length; i += 4) {
    assert.equal(graphite[i], graphite[i + 1]);
    assert.equal(fineLine[i], fineLine[i + 1]);
    if (colored[i] !== colored[i + 1] || colored[i + 1] !== colored[i + 2]) coloredPixels++;
  }
  assert.ok(coloredPixels > 0);
  assert.notDeepEqual(graphite, fineLine);
});
test('film looks retain color and produce distinct grades', () => {
  const looks = ['kodakgold', 'kodakportra', 'kodakektar', 'kodakektachrome', 'kodakultramax', 'fujivelvia', 'fujichrome', 'fujipro400h', 'fujisuperia', 'fujiastia', 'fujiprovia', 'cinestill800t', 'cinestill400d', 'agfavista', 'lomometropolis', 'crossprocess']
    .map((style) => apply(original, width, height, style, 100));
  for (let i = 0; i < looks.length; i++) {
    assert.ok(looks[i].some((value, index) => index % 4 === 0 && value !== looks[i][index + 1]));
    for (let j = i + 1; j < looks.length; j++) assert.notDeepEqual(looks[i], looks[j]);
  }
});
test('Kodak Tri-X preset outputs high-contrast monochrome', () => {
  const output = apply(original, width, height, 'kodaktrix', 100);
  for (let i = 0; i < output.length; i += 4) {
    assert.equal(output[i], output[i + 1]);
    assert.equal(output[i + 1], output[i + 2]);
  }
});
test('invalid style and dimensions fail clearly', () => {
  assert.throws(() => apply(original, width, height, 'missing'));
  assert.throws(() => apply(original, 2, 2, 'oil'));
});
