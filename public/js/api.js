
import { getToken } from './session.js';

const API_BASE_URL = '/api';

async function apiRequest(path, options = {}) {
  const token = getToken();

  const headers = {
    ...(options.body !== undefined
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(token
      ? { Authorization: `Bearer ${token}` }
      : {}),
    ...options.headers,
  };

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      body:
        options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
    });
  } catch {
    const error = new Error(
      'Unable to connect to the server. Please try again.'
    );
    error.code = 'NETWORK_ERROR';
    throw error;
  }

  let payload;

  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const errorData = payload.error ?? {};

    const error = new Error(
      errorData.message || `Request failed with status ${response.status}`
    );

    error.code = errorData.code || 'REQUEST_FAILED';
    error.status = response.status;

    throw error;
  }

  return payload;
}

export async function listEvents(criteria = {}) {
  const params = new URLSearchParams();

  if (criteria.q) params.set('q', criteria.q);
  if (criteria.city) params.set('city', criteria.city);
  if (criteria.from) params.set('from', criteria.from);
  if (criteria.to) params.set('to', criteria.to);

  if (criteria.maxPriceCents !== undefined) {
    params.set('maxPriceCents', criteria.maxPriceCents);
  }

  if (criteria.onlyAvailable) {
    params.set('onlyAvailable', 'true');
  }

  if (criteria.sort) {
    params.set('sort', criteria.sort);
  }

  const query = params.toString();

  return apiRequest(
    `/events${query ? `?${query}` : ''}`
  );
}

export async function getEvent(eventId) {
  return apiRequest(`/events/${encodeURIComponent(eventId)}`);
}

export async function createBooking({
  eventId,
  tierId,
  quantity,
}) {
  return apiRequest('/bookings', {
    method: 'POST',
    body: {
      eventId,
      tierId,
      quantity,
    },
  });
}

export async function pay(reference, outcome = 'approved') {
  return apiRequest(
    `/bookings/${encodeURIComponent(reference)}/pay`,
    {
      method: 'POST',
      body: { outcome },
    }
  );
}

export async function cancel(reference) {
  return apiRequest(
    `/bookings/${encodeURIComponent(reference)}/cancel`,
    {
      method: 'POST',
    }
  );
}

export async function getMyBookings() {
  return apiRequest('/bookings');
}

export async function signup({
  email,
  password,
  role = 'attendee',
}) {
  return apiRequest('/auth/signup', {
    method: 'POST',
    body: { email, password, role },
  });
}

export async function login({ email, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export async function getMe() {
  return apiRequest('/auth/me');
}

export async function createEvent(eventData) {
  return apiRequest('/events', {
    method: 'POST',
    body: eventData,
  });
}

export async function addTier(eventId, tierData) {
  return apiRequest(
    `/events/${encodeURIComponent(eventId)}/tiers`,
    {
      method: 'POST',
      body: tierData,
    }
  );
}

export async function publishEvent(eventId) {
  return apiRequest(
    `/events/${encodeURIComponent(eventId)}/publish`,
    {
      method: 'POST',
    }
  );
}

export async function unpublishEvent(eventId) {
  return apiRequest(
    `/events/${encodeURIComponent(eventId)}/unpublish`,
    {
      method: 'POST',
    }
  );
}

export async function getOrganizerEvents() {
  return apiRequest('/organizer/events');
}
