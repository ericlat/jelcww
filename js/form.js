const form = document.getElementById('contactForm');
const submitBtn = document.getElementById('submitBtn');
const formStatus = document.getElementById('formStatus');
const TOKEN_WAIT_MS = 30000;

function showStatus(message, isError) {
  formStatus.textContent = message;
  formStatus.classList.toggle('is-error', isError);
}

function setBusy(label) {
  submitBtn.disabled = Boolean(label);
  submitBtn.textContent = label || 'Send Message';
}

// Turnstile checks the visitor in the background and calls this (data-callback
// in index.html) when it has a token. It shows a checkbox only when it must.
let tokenWaiters = [];
window.onCaptchaToken = () => {
  tokenWaiters.forEach((resolve) => resolve());
  tokenWaiters = [];
};

function waitForToken() {
  const token = turnstile.getResponse();
  if (token) return Promise.resolve(token);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      resolve(turnstile.getResponse() || '');
    };
    const timer = setTimeout(done, TOKEN_WAIT_MS);
    tokenWaiters.push(done);
  });
}

// The browser checks the fields first: submit only fires when they are valid.
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!window.turnstile || !turnstile.getResponse) {
    showStatus('The robot check didn\'t load. Please refresh the page, or turn off your ad blocker, and try again.', true);
    return;
  }

  setBusy('Verifying...');
  showStatus('', false);
  const captchaToken = await waitForToken();
  if (!captchaToken) {
    setBusy(null);
    showStatus('The robot check didn\'t complete. If a check box appeared above the button, tick it, then send again.', true);
    return;
  }

  setBusy('Sending...');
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
    turnstile.reset(); // each token works only once
    setBusy(null);
  }
});
