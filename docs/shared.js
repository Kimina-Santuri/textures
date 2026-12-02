/* Buildless local prototype. No remote services, credentials, analytics or third-party requests. */
(() => {
  const key = 'textures.mockups.v1';
  const seed = {
    station: { tagline: 'Electronic music. Experimental practice. Live performance. Beats.', intro: 'An artist-led collective exploring electronic music, experimental sound, live performance and beats. Tuesdays connect the studio to the listening room: new work, improvised sets and selections from Nairobi and beyond.', hours: 'Every Tuesday · 19:00–22:00 EAT', live: false },
    shows: [
      { id: 's1', title: 'Between the grooves', artist: 'Textures residents', date: '2026-12-08', start: '19:00', end: '22:00', tags: 'Live electronics / Broken beat / Leftfield', description: 'An example resident session moving between beat constructions, hardware improvisation and leftfield club selections.', poster: 'assets/poster-mist.png', published: true, featured: true },
      { id: 's2', title: 'Beyond the familiar', artist: 'Guest selector', date: '2026-12-15', start: '19:00', end: '22:00', tags: 'Experimental / Electronic', description: 'A guest session for sounds outside the usual lanes.', poster: 'assets/poster-zahabu-sundowner.jpeg', published: true, featured: false },
      { id: 's3', title: 'A little closer', artist: 'Textures friends', date: '2026-12-22', start: '19:00', end: '22:00', tags: 'Beat session / Deconstructed club / Bass', description: 'An example beat session: unfinished loops, off-grid drums and experiments from the studio.', poster: 'assets/poster-sunday-service.jpeg', published: true, featured: false }
    ],
    artists: [
      { id:'kimina', name:'Kimina', role:'DJ / Producer / Sound engineer', kind:'DJ', location:'Nairobi, Kenya', tags:'DJ sets / Production / Sound', bio:'DJ, producer, sound engineer and educator based in Nairobi. This profile uses supplied background information as a layout example; Textures membership is not confirmed.', photo:'assets/dj-sundowner.jpeg', website:'https://kimina.co.ke', placeholder:true, published:true },
      { id:'guest', name:'Guest selector', role:'Guest artist', kind:'Guest', location:'Location to be announced', tags:'Electronic / Experimental', bio:'A space for a guest artist’s story: the sounds they collect, the places that shaped them and what they bring to the session. Replace this example when the collective confirms the roster.', photo:'assets/farcaster.jpg', website:'', placeholder:true, published:true },
      { id:'residents', name:'Textures residents', role:'Resident selectors', kind:'Collective', location:'Nairobi & beyond', tags:'Live electronics / Broken beat / Leftfield', bio:'An example group profile for the resident selectors. Introduce the people behind the weekly session here once their names, biographies and photographs are available.', photo:'assets/community.jpg', website:'', placeholder:true, published:true }
    ],
    // Archive photographs as placeholders: real events and people, not confirmed Textures nights.
    gallery: [
      { id:'g1', image:'assets/gallery/room.jpg', thumb:'assets/gallery/room-thumb.jpg', caption:'The room before doors', place:'The Mist, Westlands', date:'2026-08-08', published:true },
      { id:'g2', image:'assets/gallery/duo.jpg', thumb:'assets/gallery/duo-thumb.jpg', caption:'Live electronics and clarinet', place:'The Mist, Westlands', date:'2026-08-08', published:true },
      { id:'g3', image:'assets/gallery/booth.jpg', thumb:'assets/gallery/booth-thumb.jpg', caption:'Hands on the mixer', place:'The Mist, Westlands', date:'2026-08-08', published:true },
      { id:'g4', image:'assets/gallery/crowd.jpg', thumb:'assets/gallery/crowd-thumb.jpg', caption:'The floor at full volume', place:'The Mist, Westlands', date:'2026-08-08', published:true },
      { id:'g5', image:'assets/gallery/daytime.jpg', thumb:'assets/gallery/daytime-thumb.jpg', caption:'Afternoon session, before the sun goes', place:'Outdoor session, Nairobi', date:'2026-11-01', published:true },
      { id:'g6', image:'assets/gallery/controller.jpg', thumb:'assets/gallery/controller-thumb.jpg', caption:'Building the set live', place:'Outdoor session, Nairobi', date:'2026-11-01', published:true },
      { id:'g7', image:'assets/gallery/outdoor.jpg', thumb:'assets/gallery/outdoor-thumb.jpg', caption:'Under the plants: the open-air booth', place:'Outdoor session, Nairobi', date:'2026-11-01', published:true },
      { id:'g8', image:'assets/gallery/mural.jpg', thumb:'assets/gallery/mural-thumb.jpg', caption:'Back-to-back at the mural wall', place:'Outdoor session, Nairobi', date:'2026-11-01', published:true },
      { id:'g9', image:'assets/gallery/studio.jpg', thumb:'assets/gallery/studio-thumb.jpg', caption:'Rehearsal day in the studio', place:'Studio, Nairobi', date:'2026-11-01', published:true }
    ],
    mixes: [
      { id: 'm1', title: 'The long way home', artist: 'Resident selection', date: '2026-11-24', duration: '1 hr 32 min', tags: 'Electroacoustic / Dub / Experimental', artwork: 'assets/farcaster.jpg', published: true },
      { id: 'm2', title: 'Soft edges, heavy drums', artist: 'Guest selection', date: '2026-11-17', duration: '1 hr 08 min', tags: 'Beat tape / Broken rhythms / Percussion', artwork: 'assets/still-water.jpg', published: true }
    ]
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  let volatile;
  function read() {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const value = JSON.parse(stored);
        if (value?.station && Array.isArray(value.shows) && Array.isArray(value.mixes)) {
          // Older drafts predate the artist roster; add fixtures without resetting saved work.
          if(!Array.isArray(value.artists))value.artists=clone(seed.artists);
          // Older drafts predate the gallery too.
          if(!Array.isArray(value.gallery))value.gallery=clone(seed.gallery);
          const editorialUpdates={"Different sounds. Shared frequencies.": "Electronic music. Experimental practice. Live performance. Beats.", "A Tuesday gathering for curious ears. DJ sets, deep cuts and unexpected connections, from Nairobi and beyond.": "An artist-led collective exploring electronic music, experimental sound, live performance and beats. Tuesdays connect the studio to the listening room: new work, improvised sets and selections from Nairobi and beyond.", "Broken beat / Soul / Leftfield": "Live electronics / Broken beat / Leftfield", "Slow beginnings, loose rhythms and the records that bring us together. Three hours with the residents.": "An example resident session moving between beat constructions, hardware improvisation and leftfield club selections.", "Jazz / Future beats / Soul": "Beat session / Deconstructed club / Bass", "One last Tuesday together before the year turns.": "An example beat session: unfinished loops, off-grid drums and experiments from the studio.", "Dub / Downtempo / Deep listening": "Electroacoustic / Dub / Experimental", "Broken beat / Percussion": "Beat tape / Broken rhythms / Percussion"};
          for(const record of [value.station,...value.shows,...value.mixes,...(value.artists||[])]){
            for(const field of ['tagline','intro','tags','description'])if(Object.hasOwn(editorialUpdates,record[field]))record[field]=editorialUpdates[record[field]];
          }
          // Refresh only the untouched initial artwork, preserving customised programmes.
          const originalFeature=value.shows.find(show=>show.id==='s1'&&show.title==='Between the grooves'&&show.poster==='assets/dj-sundowner.jpeg');
          if(originalFeature)originalFeature.poster='assets/poster-mist.png';
          // Give the untouched second example its own poster, so the programme doesn't repeat one image.
          const originalSecond=value.shows.find(show=>show.id==='s2'&&show.title==='Beyond the familiar'&&show.poster==='assets/poster-mist.png');
          if(originalSecond)originalSecond.poster='assets/poster-zahabu-sundowner.jpeg';
          return value;
        }
      }
    } catch { /* Use the fixtures if storage is blocked or a local draft is malformed. */ }
    return clone(volatile || seed);
  }
  function save(value) {
    volatile = clone(value);
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }
  function reset() { return save(clone(seed)); }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function safeImage(value) {
    if (/^assets\/(gallery\/)?[a-z0-9.-]+$/i.test(value) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
    return 'assets/dj-sundowner.jpeg';
  }
  function safeURL(value) { try {const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';} }
  function date(value, options = {day:'numeric', month:'short'}) {
    const d = new Date(`${value}T12:00:00+03:00`);
    return Number.isNaN(d.getTime()) ? 'Date to confirm' : d.toLocaleDateString('en-GB', { ...options, timeZone:'Africa/Nairobi' });
  }
  let timeout;
  function toast(text) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text; el.classList.add('visible'); clearTimeout(timeout);
    timeout = setTimeout(() => el.classList.remove('visible'), 6500);
  }
  // Files live in IndexedDB rather than bloating localStorage. No uploads leave the browser.
  function database() {
    return new Promise((resolve,reject) => {
      const request = indexedDB.open('textures-local-audio', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function audioFile(id, file) {
    const db = await database();
    return new Promise((resolve,reject) => {
      const transaction = db.transaction('files', file ? 'readwrite' : 'readonly');
      const request = file ? transaction.objectStore('files').put(file,id) : transaction.objectStore('files').get(id);
      transaction.oncomplete = () => { db.close(); resolve(request.result); };
      transaction.onerror = () => { db.close(); reject(transaction.error); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    });
  }
  const looks={signal:{label:'Local signal',colour:'#eef4f5'},ground:{label:'Red earth',colour:'#493b30'},night:{label:'Night radio',colour:'#081c29'},print:{label:'Poster club',colour:'#ff756a'},blue:{label:'Blue hour',colour:'#e8e7fa'},field:{label:'Field notes',colour:'#ffffff'},sun:{label:'Sunroom',colour:'#efcb42'},commons:{label:'Commons',colour:'#e2ede6'},after:{label:'Afterimage',colour:'#24182c'}};
  window.Textures = { looks, key, read, save, reset, esc, safeImage, safeURL, date, toast, audioFile };
})();
