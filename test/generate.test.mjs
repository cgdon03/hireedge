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


test('rejects whitespace before spending a model call', async () => {
  let calls = 0;
  global.fetch = async () => { calls += 1; throw new Error('unexpected'); };
  const body = { prompt: '   ', messages: [{ role: 'user', content: '   ' }] };
  assert.equal((await call({ body })).code, 400);
  assert.equal(calls, 0);
});

test('invalid model text never reaches the client as successful output', async () => {
  const body = { prompt: 'hello', messages: [{ role: 'user', content: 'hello' }] };
  for (const content of ['', '   ', { message: 'wrong type' }, null]) {
    global.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) });
    const out = await call({ body, headers: { 'x-real-ip': '192.0.2.7' } });
    assert.equal(out.code, 502);
    assert.equal(out.body.result, undefined);
  }
});

test('provider refusal overrides a misleading result and does not echo details', async () => {
  const body = { prompt: 'hello', messages: [{ role: 'user', content: 'hello' }] };
  global.fetch = async () => ({ ok: false, json: async () => ({ choices: [{ message: { content: 'private detail' } }] }) });
  const out = await call({ body, headers: { 'x-real-ip': '192.0.2.8' } });
  assert.equal(out.code, 502);
  assert.deepEqual(out.body, { error: 'Generation failed. Try again.' });
});

test('asks for a model that exists and leaves room for its answer', async () => {
  let sent;
  global.fetch = async (_url, o) => { sent = JSON.parse(o.body); return { json: async () => ({ choices: [{ message: { content: 'ok' } }] }) }; };
  const body = { prompt: 'hello', messages: [{ role: 'user', content: 'hello' }] };
  assert.equal((await call({ body, headers: { host: 'app.test', 'x-real-ip': '192.0.2.8' } })).code, 200);
  assert.equal(sent.model, 'openai/gpt-oss-120b');
  assert.deepEqual([sent.reasoning_effort, sent.include_reasoning, sent.max_completion_tokens, sent.max_tokens], ['low', false, 3000, undefined]);
});

test('says that the free answers are used up when the provider has none left', async () => {
  process.env.GROQ_API_KEY = 'test';
  global.fetch = async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'private detail' } }) });
  const body = { prompt: 'hi', messages: [{ role: 'user', content: 'hi' }] };
  const out = await call({ body, headers: { 'x-real-ip': '192.0.2.44' } });
  assert.equal(out.code, 429);
  assert.match(out.body.error, /used up for now/);
});

test('page shows no user numbers or reviews without proof', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /trusted by|★|real results|worth every penny|satisfaction rate|more callbacks|[\d,]+\+ (?:users|job seekers)/i);
});
