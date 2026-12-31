// The beat: tapped along to a song, or from the game's own tracks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Beat, hit, tempoOf } from '../src/beat.js';
import { TRACKS } from '../src/tracks.js';

const taps = (bpm, n, wobble = 0) => Array.from({ length: n }, (_, i) => 5000 + (i * 60000) / bpm + wobble * Math.sin(i * 2.4));

test('taps give the tempo, even sloppy ones', () => {
  assert.equal(tempoOf(taps(120, 3)), null);
  for (const bpm of [72, 96, 120, 128, 174]) assert.equal(tempoOf(taps(bpm, 12, 9)).bpm, bpm);
  const { zero } = tempoOf(taps(120, 12, 12));
  assert.ok(Math.abs(zero - 5000) < 12);
  assert.equal(tempoOf([0, 500, 1000, 2100, 2500]), null, 'no beat at all');
});

test('no tempo is quicker or slower than lights can follow', () => {
  assert.equal(tempoOf(taps(240, 8)).bpm, 120);
  assert.equal(tempoOf(taps(50, 8)).bpm, 100);
});

test('one tap later on lines the beat up again and keeps the tempo', () => {
  const beat = new Beat();
  assert.equal(beat.count(0), null);
  assert.deepEqual(taps(120, 4).map((t) => beat.tap(t)), [3, 2, 1, 0]);
  assert.ok(Math.abs(beat.count(5000) - Math.round(beat.count(5000))) < 0.01);
  assert.equal(beat.tap(60130), 0);
  assert.equal(beat.bpm, 120);
  assert.equal(beat.count(60130), 0);
  assert.equal(beat.count(60630), 1);
  beat.forget();
  assert.equal(beat.count(1), null);
  assert.equal(new Beat(9999).bpm, 0);
});

test('a beat is hardest as it falls', () => {
  assert.equal(hit(7), 1);
  assert.ok(hit(7.3) > hit(7.6) && hit(7.99) < 0.01);
});

test('every part of a track is a whole number of beats', () => {
  for (const t of TRACKS) assert.ok(Math.abs((t.seconds * t.bpm) / 60 - Math.round((t.seconds * t.bpm) / 60)) < 1e-6, t.id);
});
