
import { login, signup } from '../api.js';
import { saveSession } from '../session.js';

const form = document.querySelector('#auth-form');
const emailInput = document.querySelector('#email');
const passwordInput = document.querySelector('#password');
const roleField = document.querySelector('#role-field');
const roleInput = document.querySelector('#role');
const message = document.querySelector('#auth-message');
const submitButton = document.querySelector('#submit-button');
const switchButton = document.querySelector('#switch-mode');
const switchText = document.querySelector('#switch-text');
const title = document.querySelector('#form-title');
const description = document.querySelector('#form-description');

let signupMode = false;

switchButton.addEventListener('click', () => {
  signupMode = !signupMode;

  title.textContent = signupMode ? 'Create account' : 'Login';

  description.textContent = signupMode
    ? 'Register for an Event Ticketing account.'
    : 'Sign in to your account.';

  submitButton.textContent = signupMode
    ? 'Create account'
    : 'Login';

  switchText.textContent = signupMode
    ? 'Already have an account?'
    : "Don't have an account?";

  switchButton.textContent = signupMode
    ? 'Login'
    : 'Sign up';

  roleField.hidden = !signupMode;

  passwordInput.autocomplete = signupMode
    ? 'new-password'
    : 'current-password';

  message.textContent = '';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  message.textContent = '';
  submitButton.disabled = true;
  submitButton.textContent = 'Please wait...';

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  try {
    const result = signupMode
      ? await signup({
          email,
          password,
          role: roleInput.value,
        })
      : await login({
          email,
          password,
        });

    saveSession({
      token: result.token,
      user: result.user,
    });

    message.textContent = 'Authentication successful. Redirecting...';

    if (result.user.role === 'organizer') {
      window.location.href = 'organizer.html';
    } else if (result.user.role === 'attendee') {
      window.location.href = 'tickets.html';
    } else {
      window.location.href = 'index.html';
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = signupMode
      ? 'Create account'
      : 'Login';
  }
});
