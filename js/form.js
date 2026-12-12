const form = document.getElementById('contactForm');
const submitBtn = document.getElementById('submitBtn');
const formStatus = document.getElementById('formStatus');

function showStatus(message, isError) {
  formStatus.textContent = message;
  formStatus.classList.toggle('is-error', isError);
}

// The browser checks the fields first: submit only fires when they are valid.
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!window.grecaptcha || !grecaptcha.getResponse) {
    showStatus('The robot check didn\'t load. Please refresh the page, or turn off your ad blocker, and try again.', true);
    return;
  }
  const recaptchaToken = grecaptcha.getResponse();
  if (!recaptchaToken) {
    showStatus('Please tick the "I\'m not a robot" box.', true);
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending...';
  showStatus('', false);

  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.elements.name.value,
        email: form.elements.email.value,
        message: form.elements.message.value,
        recaptchaToken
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
    grecaptcha.reset(); // each robot check works only once
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send Message';
  }
});
