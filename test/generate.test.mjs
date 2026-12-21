import test from 'node:test';
import assert from 'node:assert';
import { readFile } from 'node:fs/promises';

const src = await readFile(new URL('../api/generate.js', import.meta.url), 'utf8');
const { default: handler } = await import('data:text/javascript,' + encodeURIComponent(src));

async function call(req) {
  const out = {};
  const res = { status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; }, setHeader() {} };
  await handler({ method: 'POST', headers: { host: 'app.test' }, ...req }, res);
  return out;
}

test('refuses other origins and bad input without calling the model', async () => {
  process.env.GROQ_API_KEY = 'test';
  global.fetch = () => assert.fail('model called');
  assert.equal((await call({ headers: { host: 'app.test', origin: 'https://evil.test' }, body: {} })).code, 403);
  assert.equal((await call({ body: {} })).code, 400);
  assert.equal((await call({ method: 'GET' })).code, 405);
});

test('returns model text for a same-origin request', async () => {
  process.env.GROQ_API_KEY = 'test';
  global.fetch = async () => ({ json: async () => ({ choices: [{ message: { content: 'ok' } }] }) });
  const body = { prompt: 'hi', messages: [{ role: 'user', content: 'hi' }] };
  const out = await call({ headers: { host: 'app.test', origin: 'https://app.test' }, body });
  assert.deepEqual([out.code, out.body.result], [200, 'ok']);
});

test('limits repeated requests from one address', async () => {
  process.env.GROQ_API_KEY = 'test';
  global.fetch = async () => ({ json: async () => ({ choices: [{ message: { content: 'ok' } }] }) });
  const body = { prompt: 'hi', messages: [{ role: 'user', content: 'hi' }] };
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await call({ headers: { host: 'app.test', 'x-real-ip': '203.0.113.9' }, body })).code);
  assert.deepEqual([codes[9], codes[10]], [200, 429]);
});

test('page offers no checkout or client-side unlock', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /buy\.stripe\.com|REACT_APP_STRIPE|success=1|he_pro|getItem\("pro"\)/);
});

