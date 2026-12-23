// Minimal upload to Cloudflare R2 (S3-compatible) with AWS Signature V4, using only Node's crypto.
// Env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET. Recordings are ~85 MB per hour at
// 192 kbps, under R2's 5 GB single-upload limit, so one PUT is enough.
import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import {pipeline} from 'node:stream/promises';

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const sha256hex = data => crypto.createHash('sha256').update(data).digest('hex');
const encodeKey = key => key.split('/').map(encodeURIComponent).join('/');

export function signedPut({key, contentType, payloadHash, length, env = process.env, now = new Date()}) {
  const host = `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const region = 'auto', service = 's3';
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const canonicalPath = `/${env.R2_BUCKET}/${encodeKey(key)}`;
  const headers = {host, 'content-type': contentType, 'content-length': String(length), 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate};
  const names = Object.keys(headers).sort();
  const canonical = ['PUT', canonicalPath, '', ...names.map(n => `${n}:${headers[n]}`), '', names.join(';'), payloadHash].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonical)].join('\n');
  const key4 = hmac(hmac(hmac(hmac(`AWS4${env.R2_SECRET_ACCESS_KEY}`, day), region), service), 'aws4_request');
  const signature = crypto.createHmac('sha256', key4).update(toSign).digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${env.R2_ACCESS_KEY_ID}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`;
  return {url: `https://${host}${canonicalPath}`, headers};
}

// Streams the file twice (hash, then upload) so memory stays small whatever the size: an 8-hour show is ~700 MB
// and the server has 2 GB (reading it whole got the relay killed on 22 Dec 2026).
async function hashFile(file) {
  const h = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file, {highWaterMark: 1 << 20})) h.update(chunk);
  return h.digest('hex');
}
// node:https with a pipe, not fetch: on the server's Node, fetch held the whole body in memory (696 MB for a 600 MB file).
export function streamPut(url, headers, file) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, {method: 'PUT', headers}, res => {
      let text = '';
      res.on('data', d => { if (text.length < 4000) text += d; });
      res.on('end', () => resolve({ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, text: async () => text}));
      res.on('error', reject);
    });
    req.on('error', reject);
    pipeline(fs.createReadStream(file, {highWaterMark: 1 << 20}), req).catch(reject);
  });
}
export async function putObject({key, file, contentType, env = process.env, send = streamPut}) {
  const length = fs.statSync(file).size;
  const {url, headers} = signedPut({key, contentType, payloadHash: await hashFile(file), length, env});
  delete headers.host;
  const r = await send(url, headers, file);
  if (!r.ok) throw new Error(`R2 upload failed: ${r.status} ${await r.text()}`);
}

// A show's recording: upload it, then delete the server's copy, so recordings don't pile up on the radio server's
// disk (user, 2026-12-23). putObject throws if R2 didn't accept the whole file, and then the copy is kept.
export async function uploadAndRemove({key, file, contentType, env = process.env, send}) {
  await putObject({key, file, contentType, env, ...(send ? {send} : {})});
  fs.rmSync(file, {force: true});
}

// How much is stored in the R2 bucket: lists every object (ListObjectsV2, 1,000 a page) and adds up the sizes.
// Read-only. Used by the editor's "Space for uploads" card (GET /storage on the relay).
const rfc3986 = s => encodeURIComponent(s).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
export function signedList({query = {}, env = process.env, now = new Date()}) {
  const host = `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const region = 'auto', service = 's3';
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const canonicalPath = `/${env.R2_BUCKET}`;
  const qs = Object.keys(query).sort().map(k => `${rfc3986(k)}=${rfc3986(String(query[k]))}`).join('&');
  const payloadHash = sha256hex('');
  const headers = {host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate};
  const names = Object.keys(headers).sort();
  const canonical = ['GET', canonicalPath, qs, ...names.map(n => `${n}:${headers[n]}`), '', names.join(';'), payloadHash].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonical)].join('\n');
  const key4 = hmac(hmac(hmac(hmac(`AWS4${env.R2_SECRET_ACCESS_KEY}`, day), region), service), 'aws4_request');
  const signature = crypto.createHmac('sha256', key4).update(toSign).digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${env.R2_ACCESS_KEY_ID}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`;
  return {url: `https://${host}${canonicalPath}?${qs}`, headers};
}

const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
export async function bucketUsage({env = process.env, fetchFn = fetch} = {}) {
  let token = '', bytes = 0, files = 0, pages = 0;
  do {
    const query = {'list-type': '2', 'max-keys': '1000'};
    if (token) query['continuation-token'] = token;
    const {url, headers} = signedList({query, env});
    delete headers.host;
    const r = await fetchFn(url, {headers});
    if (!r.ok) throw new Error(`R2 list failed: ${r.status}`);
    const xml = await r.text();
    for (const m of xml.matchAll(/<Size>(\d+)<\/Size>/g)) { bytes += Number(m[1]); files += 1; }
    token = /<IsTruncated>true<\/IsTruncated>/.test(xml) ? unxml(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(xml)?.[1] || '') : '';
  } while (token && ++pages < 500);
  return {bytes, files};
}
