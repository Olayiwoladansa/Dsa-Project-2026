import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createClock } from '../src/lib/clock.js';

describe('Controllable clock', () => {
  it('returns the initial time', () => {
    const clock = createClock('2026-12-14T12:00:00Z');

    assert.equal(clock.now().toISOString(), '2026-12-14T12:00:00.000Z');
  });

  it('advances time', () => {
    const clock = createClock('2026-12-14T12:00:00Z');

    clock.advance(60000);

    assert.equal(clock.now().toISOString(), '2026-12-14T12:01:00.000Z');
  });

  it('sets a new time', () => {
    const clock = createClock('2026-12-14T12:00:00Z');

    clock.set('2026-12-15T12:00:00Z');

    assert.equal(clock.now().toISOString(), '2026-12-15T12:00:00.000Z');
  });

  it('does not expose its internal Date object', () => {
    const clock = createClock('2026-12-14T12:00:00Z');

    const date = clock.now();
    date.setFullYear(2030);

    assert.equal(clock.now().toISOString(), '2026-12-14T12:00:00.000Z');
  });
});