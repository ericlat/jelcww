const { app } = require('@azure/functions');
const { handleContact } = require('../contact');

app.http('contact', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: (request, context) =>
    handleContact(request, { env: process.env, fetch, log: (msg) => context.error(msg) })
});
