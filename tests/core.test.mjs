import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  box,
  pixels,
  colors,
  fileName,
  marker,
  jsonText,
  parseDocument,
  reorder,
} from '../src/core.ts';
const doc = {
  format: 'plum-steps/1',
  title: '<script> & </script>',
  lang: 'ko',
  accent: colors[0],
  slides: [
    {
      title: '여름 여행',
      text: 'hello',
      image: 'data:image/png;base64,AAAA',
      point: { x: 0.1, y: 1 },
    },
  ],
};
function asHtml(data) {
  return marker + jsonText(data) + '</script>';
}
test('guide text stays inert across a round trip', () => {
  assert.equal(jsonText(doc).includes('<'), false);
  assert.deepEqual(parseDocument(asHtml(doc)), doc);
});
test('reject external media, unsupported schema, illegal points and oversized fields', () => {
  for (const [k, v] of Object.entries({
    image: 'https://example.invalid/track.png',
    point: { x: 0, y: -2 },
    text: 'a'.repeat(601),
  })) {
    assert.throws(() => parseDocument(asHtml({ ...doc, slides: [{ ...doc.slides[0], [k]: v }] })));
  }
  for (const patch of [
    { accent: 'red' },
    { format: 7 },
    { slides: [] },
    { slides: Array(49).fill(doc.slides[0]) },
  ])
    assert.throws(() => parseDocument(asHtml({ ...doc, ...patch })));
  assert.throws(() => parseDocument('<html>Hello</html>'));
});
test('redaction rounds outwards at fractional image boundaries, even backwards', () => {
  assert.deepEqual(
    pixels(box({ x: 0.196, y: 0.895 }, { x: 0.123, y: 0.129 }), 100, 100),
    [12, 12, 8, 78],
  );
});
test('step order is immutable', () => {
  const items = [1, 2, 3];
  assert.deepEqual(reorder(items, 0, 2), [2, 3, 1]);
  assert.deepEqual(reorder(items, 1, -1), items);
  assert.deepEqual(items, [1, 2, 3]);
});
test('safe portable filenames', () => {
  assert.equal(fileName('가이드 #1/..'), '가이드-1');
  assert.equal(fileName('../../CON'), 'plum-guide');
});
test('new guides retain a recognized swatch in old editors', () => {
  const serialized = JSON.parse(jsonText({ ...doc, accent: '#d43711' }));
  assert.equal(serialized.accent, '#ad5312');
  assert.equal(parseDocument(asHtml(doc)).accent, '#d43711');
  for (const accent of colors.slice(1)) {
    const earlier = { ...doc, accent };
    assert.deepEqual(parseDocument(asHtml(earlier)), earlier);
  }
  assert.equal(
    parseDocument(asHtml({ ...serialized, hotspotColor: 'anything' })).accent,
    '#ad5312',
  );
});
