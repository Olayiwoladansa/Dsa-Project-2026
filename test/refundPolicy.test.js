import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { calculateRefund } from '../src/domain/refundPolicy.js';

const DAY = 24 * 60 * 60 * 1000;
const now = '2026-12-14T12:00:00.000Z';

function refund(daysAway, amountCents = 10001) {
  return calculateRefund({
    amountCents,
    startsAt: new Date(Date.parse(now) + daysAway * DAY).toISOString(),
    now,
  });
}

describe('Refund policy', () => {
  it('gives 100% at exactly 7 days', () => {
    assert.deepEqual(refund(7), {
      percentage: 100,
      refundAmountCents: 10001,
    });
  });

  it('gives 50% just under 7 days', () => {
    assert.deepEqual(refund(6 + 23 / 24), {
      percentage: 50,
      refundAmountCents: 5000,
    });
  });

  it('gives 50% at exactly 2 days', () => {
    assert.deepEqual(refund(2), {
      percentage: 50,
      refundAmountCents: 5000,
    });
  });

  it('gives 0% just under 2 days', () => {
    assert.deepEqual(refund(1 + 23 / 24), {
      percentage: 0,
      refundAmountCents: 0,
    });
  });

  it('rejects events that have already started', () => {
    assert.throws(
      () => calculateRefund({
        amountCents: 10000,
        startsAt: '2026-12-14T11:00:00.000Z',
        now,
      }),
      { code: 'EVENT_STARTED' }
    );
  });
});