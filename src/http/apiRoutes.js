
import { createMemoryRepository } from '../repositories/memory.js';
import { createEventService } from '../services/eventService.js';
import { createBookingService } from '../services/bookingService.js';
import { createAuthService } from '../services/authService.js';
import { createMockPaymentGateway } from '../lib/mockPaymentGateway.js';
import { requireUser, requireRole } from './guards.js';
import { Router } from './router.js';
import { DomainError } from '../domain/errors.js';

function requireBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new DomainError('VALIDATION', 'A JSON object is required');
  }

  return body;
}

function parseBoolean(value) {
  if (value === undefined) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;

  throw new DomainError(
    'VALIDATION',
    'onlyAvailable must be true or false'
  );
}

function parseOptionalNumber(value, field) {
  if (value === undefined) return undefined;

  const number = Number(value);

  if (!Number.isInteger(number)) {
    throw new DomainError(
      'VALIDATION',
      `${field} must be a whole number`
    );
  }

  return number;
}

export function createApiRouter({
  repository = createMemoryRepository(),
  paymentGateway = createMockPaymentGateway(),
  tokenSecret = process.env.JWT_SECRET,
} = {}) {
  const router = new Router();

  const eventService = createEventService(repository);
  const bookingService = createBookingService(
    repository,
    paymentGateway
  );
  const authService = createAuthService({
    repository,
    tokenSecret,
  });

  // S01: Create an account.
  router.post('/api/auth/signup', async ({ body }) => {
    const data = requireBody(body);
    const result = await authService.signup(data);

    return {
      status: 201,
      body: result,
    };
  });

  // S01: Log in.
  router.post('/api/auth/login', async ({ body }) => {
    const data = requireBody(body);
    const result = await authService.login(data);

    return {
      status: 200,
      body: result,
    };
  });

  // S01: Return the authenticated user's public profile.
  router.get('/api/auth/me', async ({ request }) => {
    const currentUser = requireUser(request, {
      secret: tokenSecret,
    });

    const user = await repository.getUserById(currentUser.id);

    if (!user) {
      throw new DomainError(
        'UNAUTHENTICATED',
        'Account not found'
      );
    }

    return {
      status: 200,
      body: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
      },
    };
  });

  // S02: Create an event. Organizers only.
  router.post('/api/events', async ({ request, body }) => {
    const data = requireBody(body);

    const user = requireRole(
      requireUser(request, { secret: tokenSecret }),
      'organizer'
    );

    const event = await eventService.createEvent({
      ...data,
      organizerId: user.id,
    });

    return {
      status: 201,
      body: event,
    };
  });

  // S02: List events belonging to the logged-in organizer.
  router.get('/api/organizer/events', async ({ request }) => {
    const user = requireRole(
      requireUser(request, { secret: tokenSecret }),
      'organizer'
    );

    const allEvents = await repository.listEvents();

    const events = allEvents.filter(
      (event) => event.organizerId === user.id
    );

    return {
      status: 200,
      body: { events },
    };
  });

  // S03: Add a ticket tier. Only the owning organizer.
  router.post(
    '/api/events/:id/tiers',
    async ({ request, params, body }) => {
      const data = requireBody(body);

      const user = requireRole(
        requireUser(request, { secret: tokenSecret }),
        'organizer'
      );

      const tier = await eventService.addTier(
        params.id,
        data,
        user.id
      );

      return {
        status: 201,
        body: tier,
      };
    }
  );

  // S04: Publish an event.
  router.post(
    '/api/events/:id/publish',
    async ({ request, params }) => {
      const user = requireRole(
        requireUser(request, { secret: tokenSecret }),
        'organizer'
      );

      const event = await eventService.publishEvent(
        params.id,
        user.id
      );

      return {
        status: 200,
        body: event,
      };
    }
  );

  // S04: Unpublish an event.
  router.post(
    '/api/events/:id/unpublish',
    async ({ request, params }) => {
      const user = requireRole(
        requireUser(request, { secret: tokenSecret }),
        'organizer'
      );

      const event = await eventService.unpublishEvent(
        params.id,
        user.id
      );

      return {
        status: 200,
        body: event,
      };
    }
  );

  // S05: Public event search and sorting.
  router.get('/api/events', async ({ request }) => {
    const params = new URL(
      request.url,
      'http://localhost'
    ).searchParams;

    const criteria = {
      q: params.get('q') ?? undefined,
      city: params.get('city') ?? undefined,
      from: params.get('from') ?? undefined,
      to: params.get('to') ?? undefined,

      maxPriceCents: parseOptionalNumber(
        params.get('maxPriceCents') ?? undefined,
        'maxPriceCents'
      ),

      onlyAvailable: parseBoolean(
        params.get('onlyAvailable') ?? undefined
      ),
    };

    const sortBy = params.get('sort') ?? 'date';

    const events = await eventService.listEvents(
      criteria,
      sortBy
    );

    return {
      status: 200,
      body: { events },
    };
  });

  // S05: Get details and ticket tiers for one published event.
  router.get('/api/events/:id', async ({ params }) => {
    const event = await repository.getEvent(params.id);

    if (!event || event.status !== 'published') {
      throw new DomainError(
        'NOT_FOUND',
        'Event not found'
      );
    }

    const tiers = await repository.listTiersByEvent(params.id);

    return {
      status: 200,
      body: {
        ...event,
        tiers,
      },
    };
  });

  // S06: Book tickets. Attendees only.
  router.post('/api/bookings', async ({ request, body }) => {
    const data = requireBody(body);

    const user = requireRole(
      requireUser(request, { secret: tokenSecret }),
      'attendee'
    );

    const booking = await bookingService.createBooking({
      ...data,
      userId: user.id,
    });

    return {
      status: 201,
      body: booking,
    };
  });

  // S13: List only the current attendee's bookings.
  router.get('/api/bookings', async ({ request }) => {
    const user = requireRole(
      requireUser(request, { secret: tokenSecret }),
      'attendee'
    );

    const bookings = await bookingService.listBookings({
      userId: user.id,
    });

    return {
      status: 200,
      body: { bookings },
    };
  });

  // S13: Read one booking, with ownership protection.
  router.get(
    '/api/bookings/:reference',
    async ({ request, params }) => {
      const user = requireRole(
        requireUser(request, { secret: tokenSecret }),
        'attendee'
      );

      const booking = await bookingService.getBooking({
        reference: params.reference,
        userId: user.id,
      });

      return {
        status: 200,
        body: booking,
      };
    }
  );

  // S07: Make a mock payment.
  router.post(
    '/api/bookings/:reference/pay',
    async ({ request, params, body }) => {
      const data = body === undefined ? {} : requireBody(body);

      const user = requireRole(
        requireUser(request, { secret: tokenSecret }),
        'attendee'
      );

      const booking = await bookingService.payBooking({
        reference: params.reference,
        userId: user.id,
        outcome: data.outcome ?? 'approved',
      });

      return {
        status: 200,
        body: booking,
      };
    }
  );

  // Cancel an unpaid booking.
  router.post(
    '/api/bookings/:reference/cancel',
    async ({ request, params }) => {
      const user = requireRole(
        requireUser(request, { secret: tokenSecret }),
        'attendee'
      );

      const booking = await bookingService.cancelBooking({
        reference: params.reference,
        userId: user.id,
      });

      return {
        status: 200,
        body: booking,
      };
    }
  );

  return router;
}
