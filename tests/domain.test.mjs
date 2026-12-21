import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bounds,
  clusters,
  focus,
  fold,
  intent,
  previewRegion,
} from '../src/features/discovery/domain.ts';
import { parseIntent, validate } from '../supabase/functions/mihnati-ai/intent.ts';
test('Arabic normalization and bilingual categories', () => {
  assert.equal(intent('  سَبّاك '), 'plumbing');
  assert.equal(intent('ELECTRICIAN'), 'electric');
  assert.equal(fold('إِضَاءَة'), 'اضاءه');
  assert.equal(intent(''), undefined);
});
test('viewport edges and cluster membership', () => {
  const camera = focus(32, 35, 2);
  assert.deepEqual(bounds(camera), { w: 34, e: 36, s: 31, n: 33 });
  assert.deepEqual(clusters([camera, camera, focus(32.6, 35)], camera).map((g) => g.length), [
    2,
    1,
  ]);
});
test('uncertainty, consent, structured intent and input bounds', () => {
  assert.equal(parseIntent('{"category":"electric","confidence":0.3}'), null);
  assert.deepEqual(parseIntent('{"category":"electric","confidence":0.8}'), {
    category: 'electric',
  });
  assert.equal(parseIntent('{"category":"unknown","confidence":1}'), null);
  assert.equal(validate({ text: 'washer' }), null);
  assert.equal(validate({ consent: true, text: 'a'.repeat(501) }), null);
  assert.equal(validate({ consent: true, text: 'washer', media: {} }), null);
  assert.equal(validate({ consent: true, text: 'washer' }).text, 'washer');
});

import { cleanJpeg } from '../supabase/functions/portfolio/jpeg.ts';
test('portfolio refuses empty or over-limit data', () => {
  assert.throws(() => cleanJpeg(new Uint8Array()));
  assert.throws(() => cleanJpeg(new Uint8Array(2000001)));
});

import { suggestions, validListing } from '../src/features/discovery/domain.ts';
test('English suggestions, typo correction and map result validation', () => {
  assert.equal(suggestions('plumbr')[0][0], 'plumbing');
  assert.equal(suggestions('كهر')[0][0], 'electric');
  const p = {
    id: 'test',
    name: 'test',
    city: 'Test',
    specialty: 'test',
    latitude: 31,
    longitude: 35,
    review_count: 0,
    rating: null,
  };
  assert.equal(validListing(p), true);
  assert.equal(validListing({ ...p, latitude: null }), false);
  assert.equal(validListing({ ...p, meters: -1 }), false);
});

import { bookingDays, validDate } from '../src/features/bookings/dates.ts';
test('Palestine local booking days, leap years and calendar validation', () => {
  const days = bookingDays(new Date('2026-12-31T23:00:00Z'), false);
  assert.equal(days[0].id, '2027-01-01');
  assert.equal(days[13].id, '2027-01-14');
  assert.equal(validDate('2028-02-29'), true);
  assert.equal(validDate('2027-02-29'), false);
});

test('map preview handoff keeps a bounded viewport', () => {
  assert.deepEqual(previewRegion('32,35,0.13,0.13'), focus(32, 35));
  for (
    const invalid of ['0,0,1,1', '32,35,0,0', '32,35,NaN,1', '32,35,,1', '32,35,1,100', null, []]
  ) assert.equal(previewRegion(invalid), undefined);
});
