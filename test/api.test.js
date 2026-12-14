
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createAppServer } from '../src/http/app.js';
import { createMemoryRepository } from '../src/repositories/memory.js';
import { signToken } from '../src/lib/token.js';

const TEST_SECRET = 'build-7-test-secret-that-is-long-enough';

describe('REST API and Build 7 authentication', () => {
  const repository = createMemoryRepository();
  let chargeCalls = 0;

  const paymentGateway = {
    async charge({ outcome = 'approved' } = {}) {
      chargeCalls += 1;

      if (outcome === 'declined') {
        return {
          success: false,
          code: 'PAYMENT_DECLINED',
          message: 'The mock payment was declined',
        };
      }

      return {
        success: true,
        transactionId: `TEST-${chargeCalls}`,
      };
    },
  };

  const server = createAppServer({
    repository,
    paymentGateway,
    tokenSecret: TEST_SECRET,
  });

  let baseUrl;
  let organizerToken;
  let anotherOrganizerToken;
  let attendeeToken;
  let anotherAttendeeToken;

  before(async () => {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });

    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const organizer = await signup(
      'organizer@example.com',
      'password123',
      'organizer'
    );

    const anotherOrganizer = await signup(
      'organizer2@example.com',
      'password123',
      'organizer'
    );

    const attendee = await signup(
      'attendee@example.com',
      'password123',
      'attendee'
    );

    const anotherAttendee = await signup(
      'attendee2@example.com',
      'password123',
      'attendee'
    );

    organizerToken = organizer.token;
    anotherOrganizerToken = anotherOrganizer.token;
    attendeeToken = attendee.token;
    anotherAttendeeToken = anotherAttendee.token;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  });

  async function request(
    path,
    {
      method = 'GET',
      token,
      body,
    } = {}
  ) {
    const headers = {};

    if (token) {
      headers.authorization = `Bearer ${token}`;
    }

    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const payload = await response.json();

    return { response, payload };
  }

  async function signup(email, password, role) {
    const result = await request('/api/auth/signup', {
      method: 'POST',
      body: { email, password, role },
    });

    assert.equal(result.response.status, 201);
    assert.ok(result.payload.token);

    return result.payload;
  }

  async function createPublishedEvent({
    title = 'Lagos Tech Meetup',
    capacity = 5,
  } = {}) {
    const eventResult = await request('/api/events', {
      method: 'POST',
      token: organizerToken,
      body: {
        title,
        city: 'Lagos',
        venue: 'Yaba Hub',
        startsAt: '2027-06-01T17:00:00.000Z',
      },
    });

    assert.equal(eventResult.response.status, 201);

    const event = eventResult.payload;

    const tierResult = await request(
      `/api/events/${event.id}/tiers`,
      {
        method: 'POST',
        token: organizerToken,
        body: {
          name: 'General',
          priceCents: 500000,
          capacity,
        },
      }
    );

    assert.equal(tierResult.response.status, 201);

    const tier = tierResult.payload;

    const publishResult = await request(
      `/api/events/${event.id}/publish`,
      {
        method: 'POST',
        token: organizerToken,
      }
    );

    assert.equal(publishResult.response.status, 200);

    return { event, tier };
  }

  async function createBooking(
    eventId,
    tierId,
    {
      token = attendeeToken,
      quantity = 1,
    } = {}
  ) {
    return request('/api/bookings', {
      method: 'POST',
      token,
      body: {
        eventId,
        tierId,
        quantity,
      },
    });
  }

  it('creates an account and returns a token without exposing the password hash', async () => {
    const result = await request('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'new-attendee@example.com',
        password: 'password123',
      },
    });

    assert.equal(result.response.status, 201);
    assert.ok(result.payload.token);
    assert.equal(result.payload.user.role, 'attendee');
    assert.equal(result.payload.user.email, 'new-attendee@example.com');
    assert.equal(result.payload.user.passwordHash, undefined);
  });

  it('rejects duplicate email addresses', async () => {
    const result = await request('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'organizer@example.com',
        password: 'password123',
        role: 'organizer',
      },
    });

    assert.equal(result.response.status, 409);
    assert.equal(result.payload.error.code, 'EMAIL_TAKEN');
  });

  it('rejects passwords shorter than eight characters', async () => {
    const result = await request('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'short-password@example.com',
        password: '1234567',
      },
    });

    assert.equal(result.response.status, 400);
    assert.equal(result.payload.error.code, 'VALIDATION');
  });

  it('logs in with correct credentials', async () => {
    const result = await request('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'attendee@example.com',
        password: 'password123',
      },
    });

    assert.equal(result.response.status, 200);
    assert.ok(result.payload.token);
    assert.equal(result.payload.user.role, 'attendee');
  });

  it('uses the same error for an unknown email and a wrong password', async () => {
    const wrongPassword = await request('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'attendee@example.com',
        password: 'wrongpassword',
      },
    });

    const unknownEmail = await request('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'unknown@example.com',
        password: 'password123',
      },
    });

    assert.equal(wrongPassword.response.status, 401);
    assert.equal(unknownEmail.response.status, 401);

    assert.equal(
      wrongPassword.payload.error.code,
      'INVALID_CREDENTIALS'
    );

    assert.equal(
      unknownEmail.payload.error.code,
      'INVALID_CREDENTIALS'
    );

    assert.equal(
      wrongPassword.payload.error.message,
      unknownEmail.payload.error.message
    );
  });

  it('returns the current authenticated user', async () => {
    const result = await request('/api/auth/me', {
      token: attendeeToken,
    });

    assert.equal(result.response.status, 200);
    assert.equal(result.payload.user.email, 'attendee@example.com');
    assert.equal(result.payload.user.role, 'attendee');
  });

  it('rejects a missing authentication token', async () => {
    const result = await request('/api/auth/me');

    assert.equal(result.response.status, 401);
    assert.equal(result.payload.error.code, 'UNAUTHENTICATED');
  });

  it('rejects an invalid or edited token', async () => {
    const result = await request('/api/auth/me', {
      token: `${attendeeToken}edited`,
    });

    assert.equal(result.response.status, 401);
    assert.equal(result.payload.error.code, 'UNAUTHENTICATED');
  });

  it('rejects an expired token', async () => {
    const expiredToken = signToken(
      { id: 'expired-user', role: 'attendee' },
      {
        secret: TEST_SECRET,
        now: 1,
        expiresIn: 1,
      }
    );

    const result = await request('/api/auth/me', {
      token: expiredToken,
    });

    assert.equal(result.response.status, 401);
    assert.equal(result.payload.error.code, 'UNAUTHENTICATED');
  });

  it('creates, adds a tier to, publishes, and searches an event', async () => {
    const { event } = await createPublishedEvent({
      title: 'Lagos Technology Conference',
    });

    const searchResult = await request('/api/events?city=Lagos');

    assert.equal(searchResult.response.status, 200);
    assert.ok(Array.isArray(searchResult.payload.events));

    const foundEvent = searchResult.payload.events.find(
      (item) => item.id === event.id
    );

    assert.ok(foundEvent);
    assert.equal(foundEvent.title, 'Lagos Technology Conference');
  });

  it('unpublishes an event and removes it from public search', async () => {
    const { event } = await createPublishedEvent({
      title: 'Event To Unpublish',
    });

    const unpublishResult = await request(
      `/api/events/${event.id}/unpublish`,
      {
        method: 'POST',
        token: organizerToken,
      }
    );

    assert.equal(unpublishResult.response.status, 200);
    assert.equal(unpublishResult.payload.status, 'draft');

    const searchResult = await request('/api/events?city=Lagos');

    assert.equal(searchResult.response.status, 200);

    const foundEvent = searchResult.payload.events.find(
      (item) => item.id === event.id
    );

    assert.equal(foundEvent, undefined);
  });

  it('creates a booking and successfully pays for it', async () => {
    const { event, tier } = await createPublishedEvent();

    const bookingResult = await createBooking(event.id, tier.id);

    assert.equal(bookingResult.response.status, 201);

    const reference = bookingResult.payload.reference;

    assert.ok(reference);
    assert.equal(bookingResult.payload.status, 'pending');

    const previousChargeCalls = chargeCalls;

    const paymentResult = await request(
      `/api/bookings/${reference}/pay`,
      {
        method: 'POST',
        token: attendeeToken,
        body: { outcome: 'approved' },
      }
    );

    assert.equal(paymentResult.response.status, 200);
    assert.equal(paymentResult.payload.status, 'paid');
    assert.ok(paymentResult.payload.paymentTransactionId);

    assert.equal(chargeCalls, previousChargeCalls + 1);

    const repeatedPayment = await request(
      `/api/bookings/${reference}/pay`,
      {
        method: 'POST',
        token: attendeeToken,
        body: { outcome: 'approved' },
      }
    );

    assert.equal(repeatedPayment.response.status, 409);
    assert.equal(
      repeatedPayment.payload.error.code,
      'INVALID_TRANSITION'
    );

    assert.equal(chargeCalls, previousChargeCalls + 1);
  });

  it('keeps a declined booking pending and allows payment retry', async () => {
    const { event, tier } = await createPublishedEvent();

    const bookingResult = await createBooking(event.id, tier.id);

    assert.equal(bookingResult.response.status, 201);

    const reference = bookingResult.payload.reference;
    const previousChargeCalls = chargeCalls;

    const declinedResult = await request(
      `/api/bookings/${reference}/pay`,
      {
        method: 'POST',
        token: attendeeToken,
        body: { outcome: 'declined' },
      }
    );

    assert.equal(declinedResult.response.status, 409);
    assert.equal(
      declinedResult.payload.error.code,
      'PAYMENT_DECLINED'
    );

    const retryResult = await request(
      `/api/bookings/${reference}/pay`,
      {
        method: 'POST',
        token: attendeeToken,
        body: { outcome: 'approved' },
      }
    );

    assert.equal(retryResult.response.status, 200);
    assert.equal(retryResult.payload.status, 'paid');
    assert.ok(retryResult.payload.paymentTransactionId);

    assert.equal(chargeCalls, previousChargeCalls + 2);
  });

  it('does not allow another attendee to read or pay for a booking', async () => {
    const { event, tier } = await createPublishedEvent();

    const bookingResult = await createBooking(event.id, tier.id);

    assert.equal(bookingResult.response.status, 201);

    const reference = bookingResult.payload.reference;
    const previousChargeCalls = chargeCalls;

    const readResult = await request(
      `/api/bookings/${reference}`,
      { token: anotherAttendeeToken }
    );

    assert.equal(readResult.response.status, 404);
    assert.equal(readResult.payload.error.code, 'NOT_FOUND');

    const paymentResult = await request(
      `/api/bookings/${reference}/pay`,
      {
        method: 'POST',
        token: anotherAttendeeToken,
        body: { outcome: 'approved' },
      }
    );

    assert.equal(paymentResult.response.status, 404);
    assert.equal(paymentResult.payload.error.code, 'NOT_FOUND');

    assert.equal(chargeCalls, previousChargeCalls);
  });

  it('lists only the current attendee bookings', async () => {
    const { event, tier } = await createPublishedEvent();

    const beforeOwn = await request('/api/bookings', {
      token: attendeeToken,
    });

    const beforeOther = await request('/api/bookings', {
      token: anotherAttendeeToken,
    });

    const bookingResult = await createBooking(event.id, tier.id);

    assert.equal(bookingResult.response.status, 201);

    const afterOwn = await request('/api/bookings', {
      token: attendeeToken,
    });

    const afterOther = await request('/api/bookings', {
      token: anotherAttendeeToken,
    });

    assert.equal(afterOwn.response.status, 200);
    assert.equal(afterOther.response.status, 200);

    assert.equal(
      afterOwn.payload.bookings.length,
      beforeOwn.payload.bookings.length + 1
    );

    assert.equal(
      afterOther.payload.bookings.length,
      beforeOther.payload.bookings.length
    );

    assert.ok(
      afterOwn.payload.bookings.some(
        (booking) => booking.reference === bookingResult.payload.reference
      )
    );
  });

  it('does not allow an attendee to create an event', async () => {
    const result = await request('/api/events', {
      method: 'POST',
      token: attendeeToken,
      body: {
        title: 'Unauthorized Event',
        city: 'Lagos',
        venue: 'Yaba Hub',
        startsAt: '2027-06-01T17:00:00.000Z',
      },
    });

    assert.equal(result.response.status, 403);
    assert.equal(result.payload.error.code, 'FORBIDDEN');
  });

  it('does not allow another organizer to modify an event', async () => {
    const { event } = await createPublishedEvent();

    const result = await request(
      `/api/events/${event.id}/unpublish`,
      {
        method: 'POST',
        token: anotherOrganizerToken,
      }
    );

    assert.equal(result.response.status, 403);
    assert.equal(result.payload.error.code, 'FORBIDDEN');
  });

  it('rejects bookings when a ticket tier is sold out', async () => {
    const { event, tier } = await createPublishedEvent({
      capacity: 1,
    });

    const firstBooking = await createBooking(event.id, tier.id);

    assert.equal(firstBooking.response.status, 201);

    const secondBooking = await createBooking(
      event.id,
      tier.id,
      { token: anotherAttendeeToken }
    );

    assert.equal(secondBooking.response.status, 409);
    assert.equal(secondBooking.payload.error.code, 'SOLD_OUT');
  });

  it('cancels an unpaid booking and releases its seat', async () => {
    const { event, tier } = await createPublishedEvent({
      capacity: 1,
    });

    const bookingResult = await createBooking(event.id, tier.id);

    assert.equal(bookingResult.response.status, 201);

    const reference = bookingResult.payload.reference;

    const cancelResult = await request(
      `/api/bookings/${reference}/cancel`,
      {
        method: 'POST',
        token: attendeeToken,
      }
    );

    assert.equal(cancelResult.response.status, 200);
    assert.equal(cancelResult.payload.status, 'cancelled');

    const replacementBooking = await createBooking(
      event.id,
      tier.id,
      { token: anotherAttendeeToken }
    );

    assert.equal(replacementBooking.response.status, 201);
  });
});
