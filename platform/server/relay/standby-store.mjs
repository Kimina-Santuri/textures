// Textures off-air rotation: the list of tracks the standby stream plays when nobody is live.
//
//   <dir>/playlist.json   {shuffle, tracks: [{id, file, url, title, artist, album, link, seconds}], updated}
//   <dir>/playlist.txt    what standby.sh reads, one track per line: file<TAB>credit text
//   <dir>/<id>.mp3        the tracks
//
// standby.sh plays the list (shuffled or in order) and writes the track now playing to its "now" file
// (/run/textures-standby/now.txt: id<TAB>credit), which the relay reads to credit it on the website.
import fs from 'node:fs';
import path from 'node:path';

export const creditText = t => [t.title, t.artist].filter(Boolean).join(' · ');

export function loadPlaylist(dir) {
  try {
    const p = JSON.parse(fs.readFileSync(path.join(dir, 'playlist.json'), 'utf8'));
    return {shuffle: p.shuffle !== false, tracks: Array.isArray(p.tracks) ? p.tracks : [], updated: p.updated || null};
  } catch { return {shuffle: true, tracks: [], updated: null}; }
}

// Write both files atomically (standby.sh may read at any moment) and remove track files no longer listed.
export function savePlaylist(dir, pl) {
  fs.mkdirSync(dir, {recursive: true});
  const tracks = pl.tracks.filter(t => t.file && fs.existsSync(path.join(dir, t.file)));
  const out = {shuffle: pl.shuffle !== false, tracks, updated: new Date().toISOString()};
  const write = (name, text) => { const tmp = path.join(dir, `.${name}.tmp`); fs.writeFileSync(tmp, text); fs.renameSync(tmp, path.join(dir, name)); };
  write('playlist.json', JSON.stringify(out, null, 1));
  const clean = s => String(s || '').replace(/[\t\r\n]+/g, ' ').trim();
  write('playlist.txt', tracks.map(t => `${path.join(dir, t.file)}\t${clean(`Textures · off air · ${creditText(t)}`)}\t${clean(t.id)}`).join('\n') + (tracks.length ? '\n' : ''));
  write('shuffle', out.shuffle ? 'on\n' : 'off\n');
  const keep = new Set(tracks.map(t => t.file));
  for (const f of fs.readdirSync(dir)) if (/\.mp3$/.test(f) && !keep.has(f)) fs.rmSync(path.join(dir, f), {force: true});
  return out;
}

// The track playing now, from standby.sh's note: {id, title, artist, link} or null.
export function nowPlaying(dir, nowFile) {
  try {
    const [id] = fs.readFileSync(nowFile, 'utf8').split('\t');
    const t = loadPlaylist(dir).tracks.find(x => x.id === id.trim());
    return t ? {id: t.id, title: t.title, artist: t.artist, album: t.album || '', link: t.link || ''} : null;
  } catch { return null; }
}
