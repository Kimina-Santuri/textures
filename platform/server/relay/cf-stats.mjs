// Textures: copies Cloudflare's daily numbers for textures.co.ke into Supabase (table cf_daily, migration 010), so the
// editor's Overview can show them next to the site's own count and they're kept beyond Cloudflare's one-year window.
// Run every hour by textures-cf-stats.timer as the textures user. Needs, from /etc/textures/relay.env:
//   CF_ANALYTICS_TOKEN  a Cloudflare API token with Zone → Analytics → Read for textures.co.ke (set-cloudflare-token.sh)
//   CF_ZONE_ID          optional, defaults to textures.co.ke's zone
//   SUPABASE_URL, SUPABASE_SERVICE_KEY
// The first run (fewer than 30 days saved) fetches the whole year Cloudflare keeps; later runs the last 7 days.
// Prints only counts, never keys.
const env = process.env;
const ZONE = env.CF_ZONE_ID || '8331108b3b8776462e87bac105a51327';
const CF_API = env.CF_API || 'https://api.cloudflare.com/client/v4/graphql';
const key = env.SUPABASE_SERVICE_KEY || '';
const sb = key.startsWith('eyJ') ? {apikey: key, Authorization: `Bearer ${key}`} : {apikey: key};
if (!env.CF_ANALYTICS_TOKEN) { console.log('No CF_ANALYTICS_TOKEN yet: nothing to copy.'); process.exit(0); }
if (!env.SUPABASE_URL || !key) { console.error('SUPABASE_URL and SUPABASE_SERVICE_KEY are needed.'); process.exit(1); }

const day = t => new Date(t).toISOString().slice(0, 10);
const QUERY = 'query($z:String!,$a:Date!,$b:Date!){viewer{zones(filter:{zoneTag:$z}){httpRequests1dGroups(limit:400,filter:{date_geq:$a,date_leq:$b},orderBy:[date_ASC]){dimensions{date} sum{requests pageViews bytes cachedRequests threats countryMap{clientCountryName requests}} uniq{uniques}}}}}';

const have = await fetch(`${env.SUPABASE_URL}/rest/v1/cf_daily?select=day`, {headers: {...sb, Prefer: 'count=exact', Range: '0-0'}});
if (!have.ok) { console.error(`Supabase cf_daily: ${have.status} (has migration 010 been run?)`); process.exit(1); }
const saved = Number((have.headers.get('content-range') || '*/0').split('/')[1]) || 0;
const from = day(Date.now() - (saved < 30 ? 363 : 7) * 864e5), to = day(Date.now());

const r = await fetch(CF_API, {method: 'POST', headers: {Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, 'Content-Type': 'application/json'},
  body: JSON.stringify({query: QUERY, variables: {z: ZONE, a: from, b: to}})});
const data = await r.json().catch(() => ({}));
if (!r.ok || data.errors?.length) { console.error(`Cloudflare: ${r.status} ${JSON.stringify(data.errors || '').slice(0, 300)}`); process.exit(1); }
const rows = (data.data?.viewer?.zones?.[0]?.httpRequests1dGroups || []).map(g => ({
  day: g.dimensions.date, requests: g.sum.requests || 0, page_views: g.sum.pageViews || 0, uniques: g.uniq?.uniques || 0,
  bytes: g.sum.bytes || 0, cached: g.sum.cachedRequests || 0, threats: g.sum.threats || 0,
  countries: Object.fromEntries((g.sum.countryMap || []).filter(c => /^[A-Z]{2}$/.test(c.clientCountryName || '')).map(c => [c.clientCountryName, c.requests])),
  updated_at: new Date().toISOString(),
}));
if (rows.length) {
  const w = await fetch(`${env.SUPABASE_URL}/rest/v1/cf_daily?on_conflict=day`, {method: 'POST',
    headers: {...sb, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal'}, body: JSON.stringify(rows)});
  if (!w.ok) { console.error(`Supabase write: ${w.status} ${(await w.text()).slice(0, 200)}`); process.exit(1); }
}
console.log(`Cloudflare numbers copied: ${rows.length} days (${from} to ${to}); ${saved} were saved before.`);
