// Textures: a daily copy of the site and listener numbers on the radio server, so they survive even if the
// Supabase project is lost or paused. Run by textures-stats-export.timer (once a day) as the textures user:
//   /var/lib/textures/reports/textures-daily-numbers.csv   every daily total since counting began (migration 008)
//   /var/lib/textures/reports/textures-shows.csv           every broadcast with its listener numbers
//   /var/lib/textures/reports/monthly/<YYYY-MM>-*.csv      the same, kept per month (the last copy of each month stays)
// Needs SUPABASE_URL and SUPABASE_SERVICE_KEY (from /etc/textures/relay.env). Prints only file names and row counts.
import fs from 'node:fs';
import path from 'node:path';

const env = process.env;
const DIR = env.REPORTS_DIR || '/var/lib/textures/reports';
const key = env.SUPABASE_SERVICE_KEY || '';
const headers = key.startsWith('eyJ') ? {apikey: key, Authorization: `Bearer ${key}`} : {apikey: key};
if (!env.SUPABASE_URL || !key) { console.error('SUPABASE_URL and SUPABASE_SERVICE_KEY are needed.'); process.exit(1); }

async function all(table, select, order) {
  const out = [];
  for (let from = 0; ; from += 10000) {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?select=${select}&order=${order}&limit=10000&offset=${from}`, {headers});
    if (!r.ok) throw new Error(`${table}: ${r.status}`);
    const page = await r.json();
    out.push(...page);
    if (page.length < 10000) return out;
  }
}
const cell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = rows => rows.map(r => r.map(cell).join(',')).join('\n') + '\n';
const mins = r => r.ended_at ? Math.max(0, Math.round((new Date(r.ended_at) - new Date(r.started_at)) / 60000)) : '';

const stats = await all('site_stats', 'day,kind,key,count', 'day.asc,kind.asc,key.asc');
const shows = await all('broadcasts', 'started_at,ended_at,title,source,status,peak_listeners,avg_listeners', 'started_at.asc');
const files = {
  'textures-daily-numbers.csv': csv([['day', 'what', 'detail', 'count'], ...stats.map(r => [r.day, r.kind, r.key, r.count])]),
  'textures-shows.csv': csv([['started (UTC)', 'ended (UTC)', 'show', 'sent with', 'status', 'minutes', 'peak listeners', 'average listeners'],
    ...shows.map(r => [r.started_at, r.ended_at || '', r.title || '', r.source === 'butt' ? 'BUTT' : 'Go live', r.status, mins(r), r.peak_listeners ?? 0, r.avg_listeners ?? 0])]),
};
const month = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'}).slice(0, 7);
fs.mkdirSync(path.join(DIR, 'monthly'), {recursive: true});
for (const [name, text] of Object.entries(files)) {
  for (const target of [path.join(DIR, name), path.join(DIR, 'monthly', `${month}-${name}`)]) {
    fs.writeFileSync(target + '.tmp', text);
    fs.renameSync(target + '.tmp', target);   // never leaves a half-written file
  }
}
console.log(`saved ${stats.length} daily totals and ${shows.length} shows to ${DIR}`);
