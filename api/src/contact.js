const SETTINGS = ['TURNSTILE_SECRET_KEY', 'RESEND_API_KEY', 'CONTACT_FROM_EMAIL', 'CONTACT_TO_EMAIL'];
const LIMITS = { name: 100, email: 254, message: 5000 };
const MAX_BODY = 20000; // characters, including the captcha token
const CAPTCHA_ACTION = 'contact'; // matches data-action on the widget in index.html
const TIMEOUT_MS = 10000;

const reply = (status, error) => ({
  status,
  jsonBody: error ? { success: false, error } : { success: true }
});

function validate(data) {
  const fields = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = typeof data[key] === 'string' ? data[key].trim() : '';
    if (!value) return { error: 'Please fill in all fields.' };
    if (value.length > max) return { error: `Your ${key} is too long (maximum ${max} characters).` };
    fields[key] = value;
  }
  // The name goes into the subject line, so it must stay on one line.
  if (/\p{Cc}/u.test(fields.name)) return { error: 'Please check your name.' };
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(fields.email)) {
    return { error: 'Please check your email address.' };
  }
  return { fields };
}

async function isHuman(token, { env, fetch }) {
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!res.ok) throw new Error(`Turnstile returned ${res.status}`);
  const result = await res.json();
  return result.success === true && result.action === CAPTCHA_ACTION;
}

async function sendEmail({ name, email, message }, { env, fetch }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: env.CONTACT_FROM_EMAIL,
      to: env.CONTACT_TO_EMAIL,
      reply_to: email,
      subject: `New Contact: ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}`
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!res.ok) throw new Error(`Resend returned ${res.status}`);
}

// Logs never include what the visitor typed.
async function handleContact(request, { env, fetch, log }) {
  const missing = SETTINGS.filter((key) => !env[key]);
  if (missing.length) {
    log(`Contact form is missing app settings: ${missing.join(', ')}`);
    return reply(500, 'The contact form is unavailable right now. Please try again later.');
  }

  const body = await request.text();
  if (body.length > MAX_BODY) return reply(413, 'Your message is too long.');
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    data = null;
  }
  if (data === null || typeof data !== 'object') return reply(400, 'Invalid request.');

  const { fields, error } = validate(data);
  if (error) return reply(400, error);
  const token = data.captchaToken;
  if (typeof token !== 'string' || !token) {
    return reply(400, 'The robot check didn\'t complete. Please wait a moment and try again.');
  }

  try {
    if (!(await isHuman(token, { env, fetch }))) {
      return reply(400, 'The robot check failed or expired. Please try again.');
    }
    await sendEmail(fields, { env, fetch });
  } catch (e) {
    log(`Contact form failed: ${e.message}`);
    return reply(502, 'Your message could not be sent. Please try again later.');
  }
  return reply(200);
}

module.exports = { handleContact };
