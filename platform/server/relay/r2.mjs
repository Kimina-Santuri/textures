// Minimal upload to Cloudflare R2 (S3-compatible) with AWS Signature V4, using only Node's crypto.
// Env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET. Recordings are ~85 MB per hour at
// 192 kbps, under R2's 5 GB single-upload limit, so one PUT is enough.
import crypto from 'node:crypto';
import fs from 'node:fs';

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

export async function putObject({key, file, contentType, env = process.env}) {
  const body = fs.readFileSync(file);
  const {url, headers} = signedPut({key, contentType, payloadHash: sha256hex(body), length: body.length, env});
  delete headers.host;
  const r = await fetch(url, {method: 'PUT', headers, body});
  if (!r.ok) throw new Error(`R2 upload failed: ${r.status} ${await r.text()}`);
}
