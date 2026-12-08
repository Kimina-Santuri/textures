(() => {
  const {read,esc,safeImage,date,toast,audioFile} = Textures;
  let look, isLive, isArtists, view, artistId;
  const names=Object.fromEntries(Object.entries(Textures.looks).map(([key,value])=>[key,value.label]));
  function route(){
    const requested=new URLSearchParams(location.search).get('look');
    look=Object.hasOwn(Textures.looks,requested)?requested:'night';
    isLive=location.pathname.endsWith('/live.html');isArtists=location.pathname.endsWith('/artists.html');
    view=isArtists?'artists':isLive?'live':'home';artistId=new URLSearchParams(location.search).get('artist');
    document.body.dataset.page=view;document.body.dataset.look=look;
    document.querySelectorAll('[data-look-link]').forEach(a=>{a.href=`${isArtists?'artists.html':isLive?'live.html':'index.html'}?look=${a.dataset.lookLink}${isArtists&&artistId?'&artist='+encodeURIComponent(artistId):''}`;a.removeAttribute('aria-current');if(a.dataset.lookLink===look)a.setAttribute('aria-current','page');});
    document.querySelectorAll('[data-view]').forEach(a=>{a.href=`${a.dataset.view==='artists'?'artists.html':a.dataset.view==='live'?'live.html':'index.html'}?look=${look}`;a.removeAttribute('aria-current');if(a.dataset.view===view)a.setAttribute('aria-current','page');});
  }
  route();
  const icon = '<span class="play-triangle" aria-hidden="true"></span>';
  function calendar(show) {
    function stamp(time) { return new Date(`${show.date}T${time}:00+03:00`).toISOString().replace(/[-:]/g,'').replace('.000',''); }
    function text(s) { return String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;'); }
    const file = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Textures//Local design preview//EN','BEGIN:VEVENT',`UID:${show.id}-${show.date}@textures.local`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace('.000','')}`,`DTSTART:${stamp(show.start)}`,`DTEND:${stamp(show.end)}`,`SUMMARY:${text('Textures — '+show.title)}`,`DESCRIPTION:${text('Example programming from the local Textures mockup. '+show.artist+'. Times shown in East Africa Time.')}`,'END:VEVENT','END:VCALENDAR',''].join('\r\n');
    const url = URL.createObjectURL(new Blob([file],{type:'text/calendar;charset=utf-8'}));
    const a = document.createElement('a'); a.href=url; a.download=`textures-${show.date}.ics`; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast('Example show saved to a calendar file.');
  }
  function navigateLive(){history.pushState(null,'',`live.html?look=${look}`);route();render();window.scrollTo?.(0,0);}
  function onAir(station) { return station.live ? '<span class="on-air"><i></i> On air · preview</span>' : '<span class="off-air">Next transmission</span>'; }
  function player(show,station) {
    return `<div class="broadcast" id="listen"><div class="broadcast-heading">${onAir(station)}<span>Audio only</span></div><div class="broadcast-track"><button class="round-play" data-listen="live" aria-label="Open the dedicated live listening room">${icon}</button><div><strong>${esc(show?.title || 'Tuesday sessions')}</strong><span>${esc(show?.artist || 'Textures')}</span></div></div><div class="broadcast-bottom"><span>${station.live ? 'Stream connection not configured' : (show ? date(show.date,{weekday:'short',day:'numeric',month:'short'})+' · '+esc(show.start)+' EAT' : 'Next date to be announced')}</span><span>128 kbps MP3</span></div><a class="broadcast-room-link" href="live.html?look=${look}">Open the live room</a></div>`;
  }
  function render() {
    const data=read();
    const shows=data.shows.filter(s=>s.published).sort((a,b)=>a.date.localeCompare(b.date));
    const feature=shows.find(s=>s.featured)||shows[0];
    const mixes=data.mixes.filter(m=>m.published).slice(0,2);
    updateColumn(data,shows,feature);
    document.title=`Textures — ${names[look]} / ${isArtists?'Artists':isLive?'Live room':'Home'} / local study`;
    const existingAudio=document.getElementById('live-audio');
    if(existingAudio)dockMedia.append(existingAudio);
    document.getElementById('site').innerHTML=isArtists?TexturesArtists.render({data,look,artistId}):(isLive?TexturesLive:TexturesDesigns)[look]({data,shows,feature,mixes,player});
    if(isArtists)TexturesArtists.bind();
    // Home pages: the gallery sits just before the collective section, in the design's own styling.
    if(!isArtists&&!isLive&&window.TexturesGallery){const anchor=document.getElementById('collective');if(anchor)anchor.insertAdjacentHTML('beforebegin',TexturesGallery.section(data,look));}
    if(isLive){
      if(existingAudio)document.getElementById('live-audio').replaceWith(existingAudio);
      const input=document.getElementById('live-file-input');
      const liveAudio=document.getElementById('live-audio');
      if(!wiredLiveAudio.has(liveAudio)){
        wiredLiveAudio.add(liveAudio);
        wirePulse(liveAudio);window.TexturesRoom?.attach(liveAudio);
        liveAudio.addEventListener('play',()=>{const button=document.querySelector('[data-live-open]');button?.classList.add('is-playing');button?.setAttribute('aria-label','Pause audio');audio.pause();audio.hidden=true;liveAudio.hidden=false;dockTitle.textContent=liveFileName||'Local live preview';});
        const applyPending=()=>{const button=document.querySelector('[data-live-open]');button?.classList.remove('is-playing');button?.setAttribute('aria-label','Play your selected audio');if(pendingRefresh){pendingRefresh=false;render();}};
        liveAudio.addEventListener('pause',applyPending);
        liveAudio.addEventListener('ended',applyPending);
        liveAudio.addEventListener('error',()=>toast('This audio file could not be played. Try an MP3 or another supported recording.'));
      }
      if(liveFileName){document.getElementById('live-source-name').textContent=liveFileName+' · local preview';document.querySelector('.live-control-title').textContent='Your audio preview';document.querySelector('[data-live-open]').setAttribute('aria-label','Open your local audio controls');document.querySelector('[data-live-change]').textContent='Choose another local file';}
      document.querySelector('[data-live-open]').onclick=()=>{if(liveAudio.getAttribute('src')){if(liveAudio.paused){const attempt=liveAudio.play();attempt?.catch(()=>toast('Press Play in the audio controls to start playback.'));}else liveAudio.pause();}else input.click();};
      const playButton=document.querySelector('[data-live-open]');
      playButton.classList.toggle('is-playing',!liveAudio.paused&&!liveAudio.ended);
      playButton.setAttribute('aria-label',!liveAudio.getAttribute('src')?'Choose a local audio file to try this player':liveAudio.paused?'Play your selected audio':'Pause audio');
      document.querySelector('[data-live-change]').onclick=()=>input.click();
      input.onchange=()=>{
        const file=input.files[0];if(!file)return;
        liveAudio.pause();if(liveObjectURL)URL.revokeObjectURL(liveObjectURL);
        liveObjectURL=URL.createObjectURL(file);liveFileName=file.name;
        liveAudio.src=liveObjectURL;liveAudio.hidden=false;liveAudio.load();audio.hidden=true;dockTitle.textContent=file.name;
        document.getElementById('live-source-name').textContent=file.name+' · local preview';
        document.querySelector('.live-control-title').textContent='Your audio preview';
        document.querySelector('[data-live-open]').setAttribute('aria-label','Open your local audio controls');
        document.querySelector('[data-live-change]').textContent='Choose another local file';
        input.value='';
        toast('Audio selected. Press Play in the controls when you’re ready.');
      };
      document.getElementById('live-stage-media').append(liveAudio);
    }else{
      document.querySelectorAll('a[href="#listen"]').forEach(a=>a.href=`live.html?look=${look}`);
    }
    window.TexturesRoom?.sync({isLive,look});
    document.querySelector('meta[name="theme-color"]').content=Textures.looks[look].colour;
    document.querySelectorAll('[data-calendar]').forEach(b=>b.onclick=()=>calendar(shows.find(s=>s.id===b.dataset.calendar)));
    document.querySelectorAll('[data-listen]').forEach(b=>b.onclick=()=>{if(b.dataset.listen==='live'&&!isLive)navigateLive();else openPlayer(b.dataset.listen,data);});
    document.querySelectorAll('[data-details]').forEach(b=>b.onclick=()=>openDetails(shows.find(s=>s.id===b.dataset.details)));
    document.querySelectorAll('[data-gallery]').forEach(b=>b.onclick=()=>TexturesGallery.open(data,b.dataset.gallery));
  }
  let objectURL, playerRequest=0, liveObjectURL, liveFileName='', pendingRefresh=false;
  const wiredLiveAudio=new WeakSet();
  const dock=document.createElement('aside');dock.className='persistent-player';dock.setAttribute('aria-label','Persistent audio player');
  dock.innerHTML='<div class="dock-identity"><span class="textures-monogram" aria-hidden="true">t<span><svg class="tx-star" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 1.5v21M1.5 12h21M4.6 4.6l14.8 14.8M19.4 4.6 4.6 19.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span></span><span class="eyebrow">TEXTURES / LISTEN</span><strong id="dock-title">Off air · no broadcast connected</strong></div><div id="dock-media"></div><button class="button" id="dock-choose">Choose local audio</button><input id="dock-file" type="file" accept="audio/*" hidden>';
  document.body.append(dock);
  const dockTitle=document.getElementById('dock-title'),dockMedia=document.getElementById('dock-media');
  const column=document.createElement('div');column.className='listening-column';
  column.innerHTML='<div class="column-top"><span class="eyebrow">THE LISTENING ROOM</span><span class="column-offair">Off air / local preview</span></div><div class="column-pulse" aria-hidden="true">'+Array.from({length:9},(_,i)=>`<i style="--bar:${i}"></i>`).join('')+'</div><p class="column-pulse-label" id="column-playback-state" role="status">Playback pulse · idle</p><section class="column-programme"><p class="eyebrow">Next transmission / example</p><h2 id="column-show"></h2><p id="column-artist"></p><p id="column-date"></p><p id="column-tags"></p><a id="column-room" href="live.html?look=ground">Open the live room</a></section><section class="column-next"><p class="eyebrow">Following session / example</p><p id="column-next"></p></section><div class="column-foot"><span>Audio only / Nairobi</span><p>No broadcast connected. Local files stay on your device.</p><p>Planned 128 kbps stream ≈ 58 MB/hour.</p></div>';
  dock.append(column);
  function updateColumn(data,shows,feature){
    document.getElementById('column-show').textContent=feature?.title||'Next date to be announced';
    document.getElementById('column-artist').textContent=feature?feature.artist:'';
    document.getElementById('column-date').textContent=feature?date(feature.date,{weekday:'short',day:'numeric',month:'short'})+' / '+feature.start+'–'+feature.end+' EAT':'';
    document.getElementById('column-tags').textContent=feature?.tags||'';
    const next=shows.find(s=>s.id!==feature?.id);document.getElementById('column-next').textContent=next?next.title+' / '+date(next.date,{day:'numeric',month:'short'}):'More sessions to be announced.';
  }
  function wirePulse(media){
    const stop=()=>{dock.dataset.playing='false';document.getElementById('column-playback-state').textContent='Playback pulse · idle';};
    media.addEventListener('playing',()=>{dock.dataset.playing='true';document.getElementById('column-playback-state').textContent='Playback pulse · local audio';});
    for(const event of ['pause','ended','waiting','error','emptied'])media.addEventListener(event,stop);
  }
  document.addEventListener('visibilitychange',()=>{dock.dataset.documentHidden=String(document.hidden);});
  const dialog=document.getElementById('player-dialog');
  const audio=document.getElementById('audio-player');dockMedia.append(audio);audio.hidden=true;wirePulse(audio);window.TexturesRoom?.attach(audio);
  const dockFile=document.getElementById('dock-file');document.getElementById('dock-choose').onclick=()=>dockFile.click();dockFile.onchange=()=>{if(dockFile.files[0]){audio.pause();const live=document.getElementById('live-audio');if(live){live.pause();live.hidden=true;}setAudio(dockFile.files[0]);dockFile.value='';}};
  function setAudio(file) {
    if(objectURL) URL.revokeObjectURL(objectURL);
    objectURL=URL.createObjectURL(file); audio.src=objectURL; audio.hidden=false;audio.load();dockTitle.textContent=file.name;
    document.getElementById('audio-empty').hidden=true;
    document.getElementById('audio-detail').textContent=`${file.name} · local file, nothing uploaded. Press Play when ready.`;
  }
  async function openPlayer(id,data) {
    const request=++playerRequest;
    const live=document.getElementById('live-audio');if(live){live.pause();live.hidden=true;}
    audio.pause();audio.removeAttribute('src');audio.load();audio.hidden=true;
    document.getElementById('audio-empty').hidden=false;
    const mix=data.mixes.find(m=>m.id===id);
    document.getElementById('player-title').textContent=mix?mix.title:'Textures live';
    document.getElementById('player-description').textContent=mix?`${mix.artist} · ${mix.duration}`:'The live player layout is ready. This local mockup is not connected to a broadcast.';
    document.getElementById('audio-detail').textContent='Nothing plays automatically. Files stay on this computer.';
    dockTitle.textContent=mix?mix.title:'Off air · no broadcast connected';
    toast('Use the bottom player. Choose local audio if no recording is attached.');
    if(mix) try { const file=await audioFile(id);if(file&&request===playerRequest) setAudio(file); } catch {toast('Saved audio is unavailable. You can choose a local file instead.');}
  }
  audio.addEventListener('play',()=>{
    audio.hidden=false;
    const liveAudio=document.getElementById('live-audio');
    if(liveAudio){if(!liveAudio.paused)liveAudio.pause();liveAudio.hidden=true;}
  });
  audio.addEventListener('error',()=>toast('This recording could not be played. Try another local audio file.'));
  document.getElementById('audio-file').onchange=e=>{const file=e.target.files[0];if(file)setAudio(file);};
  dialog.addEventListener('close',()=>{playerRequest++;audio.pause();audio.removeAttribute('src');audio.load();if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}document.getElementById('audio-file').value='';});
  function openDetails(show) {
    const old=document.getElementById('show-dialog');if(old)old.remove();
    const el=document.createElement('dialog');el.id='show-dialog';el.className='show-dialog';
    el.innerHTML=`<form method="dialog"><button class="close-dialog" aria-label="Close show details">×</button></form><div class="show-dialog-grid"><img src="${esc(safeImage(show.poster))}" alt="Existing archive image for this example session"><div><p class="eyebrow">${date(show.date,{weekday:'long',day:'numeric',month:'long'})}</p><h2>${esc(show.title)}</h2><p>${esc(show.artist)}</p><p>${esc(show.start)}–${esc(show.end)} EAT</p><p>${esc(show.description)}</p><button class="button primary">Save the date</button><p class="small muted">Example programming. Poster from the existing image archive.</p></div></div>`;
    el.querySelector('.button').onclick=()=>calendar(show);document.body.append(el);el.showModal();
  }
  window.addEventListener('beforeunload',()=>{if(liveObjectURL)URL.revokeObjectURL(liveObjectURL);});
  window.addEventListener('storage',e=>{
    if(e.key!==Textures.key)return;
    const liveAudio=isLive?document.getElementById('live-audio'):null;
    if(liveAudio&&!liveAudio.paused&&!liveAudio.ended){
      pendingRefresh=true;
      toast('Programme updated. Page details will refresh when you pause.');
    }else render();
  });
  // Keep the document and audio nodes alive while browsing public pages.
  document.addEventListener('click',event=>{
    const link=event.target.closest?.('a[href]');if(!link||event.defaultPrevented||event.button>0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target||link.hasAttribute('download'))return;
    const url=new URL(link.getAttribute('href'),location.href),current=new URL(location.href);
    if(url.origin!==current.origin||!['index.html','live.html','artists.html'].includes(url.pathname.split('/').pop()))return;
    if(url.pathname===current.pathname&&url.search===current.search)return;
    event.preventDefault();history.pushState(null,'',url.href);route();render();
    if(url.hash)document.getElementById(url.hash.slice(1))?.scrollIntoView();else window.scrollTo?.(0,0);
    document.getElementById('main')?.setAttribute('tabindex','-1');document.getElementById('main')?.focus();
  });
  window.addEventListener('popstate',()=>{route();render();});
  render();
})();
