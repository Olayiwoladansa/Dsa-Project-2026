
import {
  getOrganizerEvents,
  createEvent,
  addTier,
  publishEvent,
  unpublishEvent,
} from '../api.js';

import { getUser } from '../session.js';
import { el, formatMoney } from '../ui.js';

const eventForm = document.querySelector('#event-form');
const tierForm = document.querySelector('#tier-form');
const eventList = document.querySelector('#organizer-events');
const organizerMessage = document.querySelector('#organizer-message');
const eventFormMessage = document.querySelector('#event-form-message');
const tierFormMessage = document.querySelector('#tier-form-message');
const eventSelect = document.querySelector('#tier-event');

function showMessage(element, text) {
  element.textContent = text;
}

function renderEvent(event) {
  const card = el('article', { className: 'event-card' }, [
    el('h3', { text: event.title }),
    el('p', { text: `${event.city} · ${event.venue}` }),
    el('p', { text: `Status: ${event.status}` }),
    el('p', {
      text: `Ticket tiers: ${(event.tierIds ?? []).length}`,
    }),
  ]);

  const action = event.status === 'published'
    ? {
        text: 'Unpublish',
        run: () => unpublishEvent(event.id),
      }
    : {
        text: 'Publish',
        run: () => publishEvent(event.id),
      };

  card.append(
    el('button', {
      type: 'button',
      text: action.text,
      onClick: async () => {
        try {
          await action.run();
          await loadEvents();
        } catch (error) {
          showMessage(organizerMessage, error.message);
        }
      },
    })
  );

  return card;
}

async function loadEvents() {
  showMessage(organizerMessage, 'Loading your events...');
  eventList.replaceChildren();
  eventSelect.replaceChildren();

  try {
    const result = await getOrganizerEvents();
    const events = Array.isArray(result) ? result : result.events ?? [];

    if (events.length === 0) {
      showMessage(organizerMessage, 'You have not created any events yet.');
      return;
    }

    showMessage(organizerMessage, `${events.length} event(s) found.`);

    for (const event of events) {
      eventList.append(renderEvent(event));

      eventSelect.append(
        el('option', {
          value: event.id,
          text: event.title,
        })
      );
    }
  } catch (error) {
    showMessage(organizerMessage, error.message || 'Could not load events.');
  }
}

const user = getUser();

if (!user || user.role !== 'organizer') {
  showMessage(
    organizerMessage,
    'Please login with an organizer account to access this dashboard.'
  );
  eventForm.hidden = true;
  tierForm.hidden = true;
} else {
  eventForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    showMessage(eventFormMessage, 'Creating event...');

    const data = new FormData(eventForm);

    try {
      await createEvent({
        title: data.get('title').trim(),
        city: data.get('city').trim(),
        venue: data.get('venue').trim(),
        startsAt: new Date(data.get('startsAt')).toISOString(),
      });

      eventForm.reset();
      showMessage(eventFormMessage, 'Event created successfully.');
      await loadEvents();
    } catch (error) {
      showMessage(eventFormMessage, error.message);
    }
  });

  tierForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    showMessage(tierFormMessage, 'Adding ticket tier...');

    const data = new FormData(tierForm);
    const price = Number(data.get('price'));
    const capacity = Number(data.get('capacity'));

    if (!Number.isFinite(price) || price < 0 ||
        !Number.isInteger(capacity) || capacity < 1) {
      showMessage(tierFormMessage, 'Enter a valid price and capacity.');
      return;
    }

    try {
      await addTier(data.get('eventId'), {
        name: data.get('name').trim(),
        priceCents: Math.round(price * 100),
        capacity,
      });

      tierForm.reset();
      showMessage(tierFormMessage, 'Ticket tier added successfully.');
      await loadEvents();
    } catch (error) {
      showMessage(tierFormMessage, error.message);
    }
  });

  loadEvents();
}

