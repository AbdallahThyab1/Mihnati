import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import pngjs from 'pngjs';
const { expo } = JSON.parse(fs.readFileSync('app.json'));
const read = (file) => pngjs.PNG.sync.read(fs.readFileSync(file));
test('opaque square launch icons and web favicon', () => {
  for (
    const [file, size] of [[expo.icon, 1024], [expo.ios.icon, 1024], [expo.web.favicon, 64], [
      'assets/brand/touch.png',
      180,
    ]]
  ) {
    const img = read(file);
    assert.equal(img.width, size);
    assert.equal(img.height, size);
    assert.equal(img.colorType, 2);
  }
});
test('adaptive foreground and monochrome fit the central mask', () => {
  const icons = expo.android.adaptiveIcon;
  for (const file of [icons.foregroundImage, icons.monochromeImage]) {
    const img = read(file);
    assert.equal(img.width, 1024);
    assert.equal(img.height, 1024);
    let count = 0;
    for (let i = 3; i < img.data.length; i += 4) {
      if (!img.data[i]) continue;
      count++;
      const p = (i - 3) / 4;
      assert.ok(Math.hypot(p % 1024 - 511.5, Math.floor(p / 1024) - 511.5) < 1024 * 33 / 108);
    }
    assert.ok(count > 100000);
  }
});
test('splash mark has a transparent perimeter', () => {
  const img = read(expo.plugins.find((p) => p[0] === 'expo-splash-screen')[1].image);
  assert.equal(img.width, 1024);
  assert.equal(img.data[3], 0);
});
