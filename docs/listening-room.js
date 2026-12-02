/* Player-led live rooms and a small, lazy, local-audio analyser. */
(()=>{
 const {esc:e,safeImage}=Textures;
 function room(args,look){
  const L=TexturesLiveParts,{data,shows,feature,mixes}=args;
  const posterSide=['print','signal','commons','sun'].includes(look)?'left':'right';
  function poster(show,label,fallback){return `<figure class="room-square"><button ${show?`data-details="${e(show.id)}"`:''} class="room-square-button" aria-label="${show?'View '+e(show.title):'Archive artwork'}"><img src="${e(safeImage(show?.poster||fallback))}" alt="Existing archive artwork used for example programming"></button><figcaption><span>${label}</span><strong>${e(show?.title||'From the image archive')}</strong></figcaption></figure>`;}
  return L.header(look)+`<main id="main" class="player-room"><section class="room-focus"><div class="room-atmosphere" aria-hidden="true"><i></i><i></i><i></i></div><div class="room-status">${L.state(data)}<span>Electronic / Experimental / Live / Beats</span></div><div class="room-player-grid" data-poster-side="${posterSide}"><div class="room-centre"><p class="eyebrow">TEXTURES / LIVE ROOM</p>${L.summary(feature)}${L.controls()}<div id="live-stage-media"></div><div class="room-motion-controls"><p class="room-motion-label">Slow ambient motion · responds during audio playback</p><button id="room-motion-toggle" class="text-button" type="button">Pause motion</button></div></div>${poster(feature,'Livestream poster / example programme','assets/dj-sundowner.jpeg')}</div></section><div class="room-programming">${L.queue(shows,feature)}${L.replays(mixes)}</div></main>`+L.footer(look);
 }
 for(const look of Object.keys(Textures.looks))TexturesLive[look]=args=>room(args,look);
 let context,active=null,timer=null,live=false,phaseStart=Date.now();
 const graphs=new WeakMap(),wired=new WeakSet();
 const preference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 let motionOverride=null;
 const reduced=()=>motionOverride===false||(motionOverride!==true&&Boolean(preference?.matches));
 async function connect(media){
  if(reduced())return;
  const AudioEngine=window.AudioContext||window.webkitAudioContext;if(!AudioEngine)return;
  try{
   context ||= new AudioEngine();
   // Do not capture native media into a suspended graph: it would mute playback.
   if(context.state!=='running')await context.resume();
   if(context.state!=='running')return;
   if(!graphs.has(media)){
    const analyser=context.createAnalyser();analyser.fftSize=256;analyser.smoothingTimeConstant=.8;
    const source=context.createMediaElementSource(media);
    try{source.connect(analyser);analyser.connect(context.destination);}
    catch(error){source.disconnect();source.connect(context.destination);throw error;}
    graphs.set(media,{analyser,bins:new Uint8Array(analyser.frequencyBinCount)});
   }
   active=media;
  }catch{ /* Keep ambient animation and native playback when analysis is unavailable. */ }
 }
 function attach(media){
  if(!media||wired.has(media))return;wired.add(media);
  media.addEventListener('play',()=>{active=media;if(live)connect(media);});
 }
 function stop(){if(timer!==null){clearTimeout(timer);timer=null;}}
 function frame(){
  timer=null;if(!live||document.hidden||reduced())return;
  const layer=document.querySelector('.room-atmosphere');if(!layer)return;
  const t=(Date.now()-phaseStart)/1000;let energy=0;
  const graph=active&&graphs.get(active);
  if(graph&&!active.paused&&!active.ended){graph.analyser.getByteFrequencyData(graph.bins);let sum=0;for(let i=1;i<graph.bins.length;i++)sum+=graph.bins[i];energy=sum/((graph.bins.length-1)*255);}
  layer.style.setProperty('--drift-x',`${Math.sin(t/8)*45}px`);
  layer.style.setProperty('--drift-y',`${Math.cos(t/11)*34}px`);
  layer.style.setProperty('--turn',`${Math.sin(t/14)*22}deg`);
  layer.style.setProperty('--react',String(1+energy*.45));
  timer=setTimeout(frame,80); // <=12.5 visual updates/sec, three transform-only shapes.
 }
 function sync({isLive}){
  live=isLive;stop();
  const button=document.getElementById('room-motion-toggle'),layer=document.querySelector('.room-atmosphere');
  if(button){button.textContent=reduced()?'Enable motion':'Pause motion';button.setAttribute('aria-pressed',String(!reduced()));button.onclick=()=>{motionOverride=reduced();sync({isLive:live});};}
  if(layer)layer.dataset.motion=reduced()?'off':'on';
  if(!live||document.hidden||reduced())return;if(active&&!active.paused)connect(active);frame();
 }
 document.addEventListener('visibilitychange',()=>sync({isLive:live}));
 preference?.addEventListener?.('change',()=>sync({isLive:live}));
 window.TexturesRoom={attach,sync};
})();
