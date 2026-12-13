const test = require('node:test');
const assert = require('node:assert/strict');
const { handleContact } = require('../src/contact');

const ENV = {
  TURNSTILE_SECRET_KEY: 'captcha-secret',
  RESEND_API_KEY: 'resend-key',
  CONTACT_FROM_EMAIL: 'Site <site@example.com>',
  CONTACT_TO_EMAIL: 'owner@example.com'
};
const VALID = { name: 'Jane Smith', email: 'jane@example.com', message: 'A table\nplease', captchaToken: 'tok' };

async function submit(body, { env = ENV, human = true, action = 'contact', captchaStatus = 200, emailStatus = 200 } = {}) {
  const calls = [];
  const logs = [];
  const fetch = async (url, options) => {
    calls.push({ url, ...options });
    return url.includes('siteverify')
      ? new Response(JSON.stringify({ success: human, action }), { status: captchaStatus })
      : new Response('{}', { status: emailStatus });
  };
  const request = { text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) };
  const res = await handleContact(request, { env, fetch, log: (m) => logs.push(m) });
  return { res, calls, logs };
}

test('verifies the visitor, then emails the owner', async () => {
  const { res, calls } = await submit(VALID);
  assert.deepEqual(res, { status: 200, jsonBody: { success: true } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  assert.equal(calls[0].body.get('secret'), 'captcha-secret');
  assert.equal(calls[0].body.get('response'), 'tok');
  const email = JSON.parse(calls[1].body);
  assert.equal(email.to, 'owner@example.com');
  assert.equal(email.from, 'Site <site@example.com>');
  assert.equal(email.reply_to, 'jane@example.com');
  assert.match(email.text, /A table\nplease/);
});

test('sends nothing when the robot check fails', async () => {
  const { res, calls } = await submit(VALID, { human: false });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 1);
});

test('rejects a token issued for another action', async () => {
  const { res, calls } = await submit(VALID, { action: 'login' });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 1);
});

test('fails closed when Turnstile is down', async () => {
  const { res, calls } = await submit(VALID, { captchaStatus: 503 });
  assert.equal(res.status, 502);
  assert.equal(calls.length, 1);
});

test('rejects bad input before calling any service', async () => {
  const bad = [
    '{', 'null', '"text"', 'x'.repeat(20001),
    { ...VALID, name: ' ' },
    { ...VALID, name: 'Jane\r\nBcc: all@example.com' },
    { ...VALID, name: 'x'.repeat(101) },
    { ...VALID, email: 'jane' },
    { ...VALID, email: 'a@example.com,b@example.com' },
    { ...VALID, email: 'jane@example.com\r\nBcc: x@example.com' },
    { ...VALID, message: ['x'] },
    { ...VALID, message: 'x'.repeat(5001) },
    { ...VALID, captchaToken: undefined },
    { ...VALID, captchaToken: {} }
  ];
  for (const body of bad) {
    const { res, calls } = await submit(body);
    assert.ok([400, 413].includes(res.status), JSON.stringify(body).slice(0, 80));
    assert.equal(calls.length, 0);
  }
});

test('reports an email failure without leaking details', async () => {
  const { res, logs } = await submit(VALID, { emailStatus: 401 });
  assert.equal(res.status, 502);
  assert.doesNotMatch(res.jsonBody.error, /401|resend/i);
  assert.doesNotMatch(logs.join(), /jane/i);
});

test('refuses to run without its settings', async () => {
  const { res, calls, logs } = await submit(VALID, { env: { ...ENV, TURNSTILE_SECRET_KEY: '' } });
  assert.equal(res.status, 500);
  assert.equal(calls.length, 0);
  assert.match(logs[0], /TURNSTILE_SECRET_KEY/);
});
