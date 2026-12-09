// Textures: relay/cf-stats.mjs against stand-ins for Cloudflare's GraphQL API and Supabase's REST API.
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '../server/relay/cf-stats.mjs');
let passed = 0; const ok = async (name, fn) => { await fn(); passed++; };

const saved = new Map(); let cfCalls = [], cfFail = false;
const server = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  if (req.url.startsWith('/graphql')) {
    cfCalls.push({auth: req.headers.authorization, ...JSON.parse(body)});
    if (cfFail) { res.writeHead(500, {'content-type': 'application/json'}); return res.end('{"errors":[{"message":"down"}]}'); }
    res.writeHead(200, {'content-type': 'application/json'});
    return res.end(JSON.stringify({data: {viewer: {zones: [{httpRequests1dGroups: [
      {dimensions: {date: '2026-12-08'}, sum: {requests: 3018, pageViews: 454, bytes: 2e8, cachedRequests: 900, threats: 0, countryMap: [{clientCountryName: 'KE', requests: 1812}, {clientCountryName: 'XX1', requests: 1}]}, uniq: {uniques: 283}},
      {dimensions: {date: '2026-12-09'}, sum: {requests: 2608, pageViews: 149, bytes: 1e8, cachedRequests: 500, threats: 22, countryMap: [{clientCountryName: 'JP', requests: 556}]}, uniq: {uniques: 132}}]}]}}}));
  }
  if (req.url.startsWith('/rest/v1/cf_daily')) {
    assert.equal(req.headers.apikey, 'sb_secret_test');
    if (req.method === 'GET') { res.writeHead(200, {'content-range': `0-0/${saved.size}`, 'content-type': 'application/json'}); return res.end('[]'); }
    assert.match(req.headers.prefer, /merge-duplicates/);
    for (const r of JSON.parse(body)) saved.set(r.day, r);
    res.writeHead(201); return res.end();
  }
  res.writeHead(404); res.end();
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const run = extra => new Promise(resolve => execFile(process.execPath, [script], {env: {PATH: process.env.PATH, SUPABASE_URL: base, SUPABASE_SERVICE_KEY: 'sb_secret_test', CF_API: base + '/graphql', ...extra}}, (err, stdout, stderr) => resolve({code: err ? err.code : 0, out: stdout + stderr})));

await ok('without a token it does nothing', async () => { const r = await run({}); assert.equal(r.code, 0); assert.match(r.out, /No CF_ANALYTICS_TOKEN/); assert.equal(cfCalls.length, 0); });
await ok('first run asks for the whole year and saves every day', async () => {
  const r = await run({CF_ANALYTICS_TOKEN: 'cf-test'});
  assert.equal(r.code, 0, r.out); assert.equal(cfCalls[0].auth, 'Bearer cf-test');
  assert.equal(cfCalls[0].variables.z, '8331108b3b8776462e87bac105a51327');
  const span = (Date.parse(cfCalls[0].variables.b) - Date.parse(cfCalls[0].variables.a)) / 864e5;
  assert.ok(span >= 360 && span <= 364, 'within Cloudflare\'s one-year window');
  assert.equal(saved.size, 2); assert.equal(saved.get('2026-12-08').uniques, 283);
  assert.deepEqual(saved.get('2026-12-08').countries, {KE: 1812}, 'odd country codes dropped');
  assert.doesNotMatch(r.out, /cf-test|sb_secret/, 'never prints keys');
});
await ok('later runs only ask for the last week', async () => {
  for (let i = 0; i < 30; i++) saved.set('2026-01-' + String(i).padStart(2, '0'), {});
  cfCalls = []; await run({CF_ANALYTICS_TOKEN: 'cf-test'});
  assert.equal((Date.parse(cfCalls[0].variables.b) - Date.parse(cfCalls[0].variables.a)) / 864e5, 7);
});
await ok('a Cloudflare failure exits with an error and writes nothing', async () => {
  cfFail = true; const before = saved.size; const r = await run({CF_ANALYTICS_TOKEN: 'cf-test'});
  assert.notEqual(r.code, 0); assert.match(r.out, /Cloudflare: 500/); assert.equal(saved.size, before); cfFail = false;
});
server.close();
console.log(`Passed ${passed} Cloudflare copy checks.`);
