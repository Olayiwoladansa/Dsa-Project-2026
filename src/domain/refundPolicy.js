import { DomainError } from './errors.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function calculateRefund({ amountCents, startsAt, now }) {
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new DomainError('VALIDATION', 'Invalid booking amount');
  }

  const eventTime = new Date(startsAt).getTime();
  const currentTime = new Date(now).getTime();

  if (!Number.isFinite(eventTime) || !Number.isFinite(currentTime)) {
    throw new DomainError('VALIDATION', 'Invalid event or current date');
  }

  const timeUntilEvent = eventTime - currentTime;

  if (timeUntilEvent <= 0) {
    throw new DomainError('EVENT_STARTED', 'The event has already started');
  }

  let percentage;

  if (timeUntilEvent >= 7 * DAY_IN_MS) {
    percentage = 100;
  } else if (timeUntilEvent >= 2 * DAY_IN_MS) {
    percentage = 50;
  } else {
    percentage = 0;
  }

  return {
    percentage,
    refundAmountCents: Math.floor(amountCents * percentage / 100),
  };
}