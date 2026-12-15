const form = document.getElementById('contactForm');
const submitBtn = document.getElementById('submitBtn');
const formStatus = document.getElementById('formStatus');
const LOAD_WAIT_MS = 10000;
const NOT_LOADED = 'The robot check didn\'t load. Please refresh the page, or turn off your ad blocker, and try again.';

function showStatus(message, isError) {
  formStatus.textContent = message;
  formStatus.classList.toggle('is-error', isError);
}

// Send stays disabled until Turnstile has a token for this visitor.
let hasToken = false;

function setBusy(label) {
  submitBtn.disabled = Boolean(label) || !hasToken;
  submitBtn.textContent = label || 'Send Message';
}

// Turnstile checks the visitor in the background and calls these (data-*-callback
// in index.html). It shows a checkbox only when it must.
window.onCaptchaToken = () => {
  hasToken = true;
  setBusy(null);
};
window.onCaptchaExpired = () => {
  hasToken = false;
  setBusy(null);
};

// A blocked script would leave Send disabled with no explanation.
setTimeout(() => {
  if (!window.turnstile) showStatus(NOT_LOADED, true);
}, LOAD_WAIT_MS);

// The browser checks the fields first: submit only fires when they are valid.
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!window.turnstile || !turnstile.getResponse) {
    showStatus(NOT_LOADED, true);
    return;
  }

  const captchaToken = turnstile.getResponse();
  if (!captchaToken) {
    onCaptchaExpired();
    showStatus('The robot check didn\'t complete. If a check box appeared above the button, tick it, then send again.', true);
    return;
  }

  setBusy('Sending...');
  showStatus('', false);
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.elements.name.value,
        email: form.elements.email.value,
        message: form.elements.message.value,
        captchaToken
      })
    });
    const data = await res.json();
    if (data.success) {
      form.reset();
      showStatus('Message sent! We\'ll get back to you soon.', false);
    } else {
      showStatus(data.error, true);
    }
  } catch {
    showStatus('Your message could not be sent. Please check your connection and try again.', true);
  } finally {
    // Each token works only once: wait for a fresh one before allowing another send.
    hasToken = false;
    turnstile.reset();
    setBusy(null);
  }
});
