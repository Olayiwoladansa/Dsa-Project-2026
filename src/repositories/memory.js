
/**
 * In-memory repository.
 * Stores users, events, ticket tiers and bookings.
 * Business rules belong in the services and domain layer.
 */

export function createMemoryRepository() {
  const users = new Map();
  const usersByEmail = new Map();

  const events = new Map();
  const tiers = new Map();
  const bookings = new Map();
  const bookingsByReference = new Map();

  return {
    // Users
    async saveUser(user) {
      const existing = usersByEmail.get(user.email);

      if (existing && existing.id !== user.id) {
        const error = new Error('Email already exists');
        error.code = 'SQLITE_CONSTRAINT_UNIQUE';
        throw error;
      }

      users.set(user.id, user);
      usersByEmail.set(user.email, user);

      return user;
    },

    async getUserByEmail(email) {
      return usersByEmail.get(email) ?? null;
    },

    async getUserById(userId) {
      return users.get(userId) ?? null;
    },

    // Events
    async saveEvent(event) {
      events.set(event.id, event);
      return event;
    },

    async getEvent(eventId) {
      return events.get(eventId) ?? null;
    },

    async listEvents() {
      return [...events.values()];
    },

    // Ticket tiers
    async saveTier(tier) {
      tiers.set(tier.id, tier);
      return tier;
    },

    async getTier(tierId) {
      return tiers.get(tierId) ?? null;
    },

    async listTiersByEvent(eventId) {
      return [...tiers.values()].filter(
        (tier) => tier.eventId === eventId
      );
    },

    // Bookings
    async saveBooking(booking) {
      bookings.set(booking.id, booking);
      bookingsByReference.set(booking.reference, booking);
      return booking;
    },

    async getBooking(bookingId) {
      return bookings.get(bookingId) ?? null;
    },

    async getBookingByReference(reference) {
      return bookingsByReference.get(reference) ?? null;
    },

    async listBookings() {
      return [...bookings.values()];
    },

    async listBookingsByUser(userId) {
      return [...bookings.values()].filter(
        (booking) => booking.userId === userId
      );
    },
  };
}
