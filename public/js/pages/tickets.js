
import { getMyBookings, cancel } from '../api.js';
import { getUser, clearSession } from '../session.js';
import { el, formatMoney } from '../ui.js';

const message = document.querySelector('#tickets-message');
const ticketList = document.querySelector('#tickets-list');

function showMessage(text, className = '') {
  message.textContent = text;
  message.className = className;
}

function renderBooking(booking) {
  const card = el('article', { className: 'event-card' }, [
    el('h3', { text: `Booking ${booking.reference}` }),
    el('p', { text: `Event: ${booking.eventId}` }),
    el('p', { text: `Ticket tier: ${booking.tierId}` }),
    el('p', { text: `Quantity: ${booking.quantity}` }),
    el('p', { text: `Total: ${formatMoney(booking.amountCents)}` }),
    el('p', { text: `Status: ${booking.status}` }),
  ]);

  if (booking.status === 'pending') {
    card.append(
      el('button', {
        type: 'button',
        text: 'Cancel booking',
        onClick: async () => {
          try {
            await cancel(booking.reference);
            await loadBookings();
          } catch (error) {
            showMessage(error.message, 'error');
          }
        },
      })
    );
  }

  return card;
}

async function loadBookings() {
  const user = getUser();

  if (!user || user.role !== 'attendee') {
    showMessage('Please login with an attendee account to view your tickets.');
    ticketList.replaceChildren();
    return;
  }

  showMessage('Loading your bookings...');
  ticketList.replaceChildren();

  try {
    const result = await getMyBookings();
    const bookings = Array.isArray(result) ? result : result.bookings ?? [];

    if (bookings.length === 0) {
      showMessage('You do not have any bookings yet.');
      return;
    }

    showMessage(`${bookings.length} booking(s) found.`);

    for (const booking of bookings) {
      ticketList.append(renderBooking(booking));
    }
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      window.location.href = 'login.html';
      return;
    }

    showMessage(error.message || 'Could not load your tickets.', 'error');
  }
}

loadBookings();
