(() => {
  const {read,save,reset,esc,safeImage,date,toast,audioFile}=Textures;
  let data=read(), selected, dirty=false;
  const images=[['assets/dj-sundowner.jpeg','DJ photograph / Sundowner'],['assets/poster-mist.png','Existing Mist event poster'],['assets/poster-zahabu-sundowner.jpeg','Existing event poster / Zahabu Sundowner'],['assets/poster-sunday-service.jpeg','Existing Sunday Service poster'],['assets/farcaster.jpg','Farcaster release artwork'],['assets/still-water.jpg','Still Water release artwork'],['assets/dj-mist.jpg','DJ photograph / The Mist'],['assets/community.jpg','Community photograph'],['assets/gallery/room.jpg','Gallery photo / The room before doors'],['assets/gallery/duo.jpg','Gallery photo / Live electronics and clarinet'],['assets/gallery/booth.jpg','Gallery photo / Hands on the mixer'],['assets/gallery/crowd.jpg','Gallery photo / The floor'],['assets/gallery/daytime.jpg','Gallery photo / Afternoon session'],['assets/gallery/controller.jpg','Gallery photo / Building the set live'],['assets/gallery/outdoor.jpg','Gallery photo / Open-air booth'],['assets/gallery/mural.jpg','Gallery photo / Mural wall'],['assets/gallery/studio.jpg','Gallery photo / Studio rehearsal']];
  function tab(){return ['shows','mixes','artists','gallery','station'].includes(location.hash.slice(1))?location.hash.slice(1):'shows';}
  function current(){const records=data[tab()];return Array.isArray(records)?records.find(x=>x.id===selected):undefined;}
  function field(label,name,value,type='text',extra=''){return `<label class="form-field">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;}
  function textarea(label,name,value,max=500){return `<label class="form-field">${label}<textarea name="${name}" maxlength="${max}">${esc(value)}</textarea></label>`;}
  function art(value,what='poster'){return `<div class="artwork-control"><img id="art-preview" src="${esc(safeImage(value))}" alt="Current artwork preview"><div><label class="form-field">${what==='photo'?'Archive photo':'Archive artwork'}<select id="art-select">${images.map(([src,label])=>`<option value="${src}" ${value===src?'selected':''}>${label}</option>`).join('')}${value.startsWith('data:')?'<option value="custom" selected>Your uploaded image</option>':''}</select></label><label class="form-field">Or choose ${what==='photo'?'a photo':'a poster'}<input id="poster-upload" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG or WebP · up to 2 MB. Stored in this browser only.</small></label></div></div>`;}
  function render(){
    const mode=tab();
    document.querySelectorAll('[data-tab]').forEach(a=>a.toggleAttribute('aria-current',a.dataset.tab===mode));
    // aria-current has an explicit token for assistive technologies.
    document.querySelectorAll('[data-tab][aria-current]').forEach(a=>a.setAttribute('aria-current','page'));
    document.getElementById('studio-title').textContent={shows:'The programme',mixes:'Back in rotation',artists:'The people',gallery:'The gallery',station:'The station'}[mode];
    const holder=document.getElementById('studio-content');
    if(mode==='station'){
      holder.innerHTML=`<form id="content-form" class="editor-card station-card"><h2>Give the station its voice</h2>${field('Short introduction','tagline',data.station.tagline,'text','required maxlength="100"')}${textarea('About the collective','intro',data.station.intro,800)}${field('Weekly broadcast hours','hours',data.station.hours,'text','required maxlength="100"')}<label class="check-field"><input type="checkbox" name="live" ${data.station.live?'checked':''}><span>Preview the on-air appearance<small>This changes the label only. It does not start a broadcast.</small></span></label><div class="form-actions"><button class="button primary" type="submit">Save station details</button><a class="button" href="index.html" target="textures-preview">Preview website</a></div><p id="save-status" class="save-status" role="status"></p></form>`;
    } else {
      const records=data[mode];
      if(!records.some(x=>x.id===selected))selected=records[0]?.id;
      const item=current();
      const list=`<div class="record-list">${records.map(x=>`<button class="record-button ${x.id===selected?'active':''}" data-record="${esc(x.id)}"><span>${mode==='artists'?esc(x.kind):x.date?date(x.date):'Undated'}</span><strong>${esc(mode==='artists'?x.name:mode==='gallery'?x.caption:x.title)}</strong><span>${esc(mode==='artists'?x.role:mode==='gallery'?x.place:x.artist)}</span><span class="state">${x.published?'Published':'Draft'}${x.featured?' · Featured':''}</span></button>`).join('')}<button class="button" id="new-record">${mode==='shows'?'Add a show':mode==='artists'?'Add an artist':mode==='gallery'?'Add a photo':'Add a mix'}</button></div>`;
      holder.innerHTML=`<div class="editor-layout">${list}${item?editor(item,mode):'<div class="editor-card"><h2>A fresh programme</h2><p>Add a show, mix or artist to get started.</p></div>'}</div>`;
      document.querySelectorAll('[data-record]').forEach(b=>b.onclick=()=>{if(!discard())return;selected=b.dataset.record;dirty=false;render();});
      document.getElementById('new-record').onclick=()=>{if(!discard())return;newRecord(mode);};
    }
    wireForm();
  }
  function editor(item,mode){
    if(mode==='artists')return artistEditor(item);
    if(mode==='gallery')return galleryEditor(item);
    const shows=mode==='shows';
    return `<form id="content-form" class="editor-card"><h2>${shows?'Shape the next session':'A session to come back to'}</h2>${field(shows?'Show title':'Mix title','title',item.title,'text','required maxlength="100"')}${field('Artist / selector','artist',item.artist,'text','required maxlength="100"')}${shows?`<div class="form-row times">${field('Broadcast date','date',item.date,'date','required')}${field('Start · EAT','start',item.start,'time','required')}${field('End · EAT','end',item.end,'time','required')}</div>`:`<div class="form-row">${field('Session date','date',item.date,'date','required')}${field('Duration','duration',item.duration,'text','required maxlength="30"')}</div>`}${field('Sounds / genres','tags',item.tags,'text','maxlength="120"')}${shows?textarea('A few words about this session','description',item.description):''}${art(shows?item.poster:item.artwork)}${shows?`<label class="check-field"><input type="checkbox" name="featured" ${item.featured?'checked':''}><span>Feature this show on the homepage<small>Only one show is featured at a time.</small></span></label>`:`<div class="mix-audio-info"><p><strong>Local audio preview</strong><br>Attach an audio file to try this mix in the website player. It stays in this browser; this is not an online upload.</p><input id="mix-audio" type="file" accept="audio/*" aria-label="Attach local audio"><p id="audio-name" class="small muted">${esc(item.audioName||'No audio file attached')}</p></div>`}<div class="form-actions"><button class="button" type="submit" name="action" value="draft">Save as draft</button><button class="button primary" type="submit" name="action" value="publish">Save & publish</button><button class="button danger" type="button" id="delete-record">Remove</button></div><p id="save-status" class="save-status" role="status"></p></form>`;
  }
  function galleryEditor(item){
    return `<form id="content-form" class="editor-card"><h2>A moment from the room</h2>${field('Caption','caption',item.caption,'text','required maxlength="120"')}${field('Where','place',item.place,'text','maxlength="80"')}${field('Date','date',item.date,'date')}${field('Photo credit','credit',item.credit||'','text','maxlength="80" placeholder="Photographer’s name"')}${art(item.image,'photo')}<p class="field-note">Photos appear in the Gallery on every home page, in the order listed here. Use photos you have permission to share, and credit the photographer.</p><div class="form-actions gallery-order"><button class="button" type="button" id="move-up">Move up</button><button class="button" type="button" id="move-down">Move down</button></div><div class="form-actions"><button class="button" type="submit" name="action" value="draft">Save as draft</button><button class="button primary" type="submit" name="action" value="publish">Save & publish</button><button class="button danger" type="button" id="delete-record">Remove</button></div><p id="save-status" class="save-status" role="status"></p></form>`;
  }
  function artistEditor(item){
    return `<form id="content-form" class="editor-card"><h2>A face behind the frequency</h2>${field('Artist name','name',item.name,'text','required maxlength="100"')}<p class="field-note">Use the same artist name in the programme to link their sessions.</p>${field('Role / introduction','role',item.role,'text','required maxlength="120"')}<div class="form-row">${field('Location','location',item.location,'text','maxlength="100"')}<label class="form-field">Profile type<select name="kind">${['DJ','Producer','Artist','Guest','Collective'].map(kind=>`<option ${item.kind===kind?'selected':''}>${kind}</option>`).join('')}</select></label></div>${field('Sounds / genres','tags',item.tags,'text','maxlength="120"')}${textarea('Biography','bio',item.bio,1600)}${field('Website (optional)','website',item.website,'url','placeholder="https://" maxlength="500"')}${art(item.photo)}<label class="check-field"><input type="checkbox" name="placeholder" ${item.placeholder?'checked':''}><span>Label this as an example profile<small>Keep this on until the collective confirms the artist and their content.</small></span></label><div class="form-actions"><button class="button" type="submit" name="action" value="draft">Save as draft</button><button class="button primary" type="submit" name="action" value="publish">Save & publish</button><button class="button danger" type="button" id="delete-record">Remove</button></div><p id="save-status" class="save-status" role="status"></p></form>`;
  }
  function discard(){if(!dirty)return true;if(!window.confirm('Leave without saving these changes?'))return false;data=read();dirty=false;return true;}
  function status(message,error=false){const el=document.getElementById('save-status');if(el){el.textContent=message;el.classList.toggle('error',error);}toast(message);}
  function newRecord(mode){
    const when=new Date('2026-12-29T12:00:00+03:00');
    const id=mode[0]+Date.now().toString(36);
    const record={id,title:mode==='shows'?'A new Tuesday session':'A new recording',artist:'To be announced',date:when.toISOString().slice(0,10),tags:'',published:false};
    if(mode==='shows')Object.assign(record,{start:'19:00',end:'22:00',description:'',poster:'assets/dj-sundowner.jpeg',featured:false});
    else Object.assign(record,{duration:'1 hr',artwork:'assets/farcaster.jpg'});
    if(mode==='gallery'){for(const key of Object.keys(record))delete record[key];Object.assign(record,{id,image:'assets/gallery/room.jpg',caption:'A new photograph',place:'',date:when.toISOString().slice(0,10),published:false});}
    if(mode==='artists'){for(const key of Object.keys(record))delete record[key];Object.assign(record,{id,name:'New artist',role:'Selector',kind:'DJ',location:'',tags:'',bio:'',photo:'assets/farcaster.jpg',website:'',placeholder:true,published:false});}
    data[mode].push(record);selected=id;dirty=true;render();
  }
  function wireForm(){
    const form=document.getElementById('content-form');if(!form)return;
    let image=current()?.[tab()==='shows'?'poster':tab()==='artists'?'photo':tab()==='gallery'?'image':'artwork'];
    form.addEventListener('input',()=>{dirty=true;const el=document.getElementById('save-status');if(el)el.textContent='Unsaved changes';});
    const choose=document.getElementById('art-select');
    if(choose)choose.onchange=()=>{if(choose.value==='custom')return;image=choose.value;document.getElementById('art-preview').src=safeImage(image);dirty=true;};
    const upload=document.getElementById('poster-upload');
    if(upload)upload.onchange=async()=>{
      const file=upload.files[0];if(!file)return;
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){upload.value='';status('Choose a JPG, PNG or WebP image smaller than 2 MB.',true);return;}
      try{
        const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
        image=value;document.getElementById('art-preview').src=safeImage(value);dirty=true;
        if(!choose.querySelector('option[value=custom]'))choose.add(new Option('Your uploaded image','custom'));
        choose.value='custom';status(tab()==='gallery'?'Photo selected. Save it to keep it.':'Poster selected. Save the show or mix to keep it.');
      }catch{status('This image could not be read. Try another file.',true);}
    };
    // Gallery order: moves the saved photo (save edits first, so nothing unsaved is lost).
    for(const [id,d] of [['move-up',-1],['move-down',1]]){const b=document.getElementById(id);if(b)b.onclick=()=>{
      if(dirty){status('Save your changes before moving this photo.',true);return;}
      const candidate=JSON.parse(JSON.stringify(data)),list=candidate.gallery,i=list.findIndex(x=>x.id===selected),j=i+d;
      if(i<0||j<0||j>=list.length){status(d<0?'This photo is already first.':'This photo is already last.');return;}
      [list[i],list[j]]=[list[j],list[i]];
      if(!save(candidate)){status('Browser storage is unavailable. The order was not changed.',true);return;}
      data=candidate;render();status(`Moved to position ${j+1} of ${list.length}. The gallery is updated.`);
    };}
    const del=document.getElementById('delete-record');if(del)del.onclick=()=>{
      const item=current();if(!confirm(`Remove “${item.name||item.title||item.caption}” from this local prototype?`))return;
      const candidate=JSON.parse(JSON.stringify(data));candidate[tab()]=candidate[tab()].filter(x=>x.id!==selected);
      if(!save(candidate)){status('Browser storage is unavailable. The item was not removed.',true);return;}
      data=candidate;selected=null;dirty=false;render();toast('Removed from this local prototype.');
    };
    form.onsubmit=async event=>{
      event.preventDefault();if(!form.reportValidity())return;
      const values=new FormData(form),candidate=JSON.parse(JSON.stringify(data));
      if(tab()==='station'){
        for(const name of ['tagline','intro','hours'])candidate.station[name]=values.get(name).trim();
        if(!candidate.station.tagline||!candidate.station.hours){status('Add an introduction and broadcast hours before saving.',true);return;}
        candidate.station.live=values.has('live');
      }else if(tab()==='gallery'){
        const item=candidate.gallery.find(x=>x.id===selected);
        for(const name of ['caption','place','date','credit'])item[name]=String(values.get(name)||'').trim();
        if(!item.caption){status('Add a caption before saving.',true);return;}
        // A changed photo drops the archive thumbnail; the full image is used in the grid instead.
        if(item.image!==image){item.image=image;delete item.thumb;}
        item.published=event.submitter?.value==='publish';
      }else if(tab()==='artists'){
        const item=candidate.artists.find(x=>x.id===selected);
        for(const name of ['name','role','location','tags','bio','website','kind'])item[name]=String(values.get(name)||'').trim();
        if(!item.name||!item.role){status('Add the artist name and role before saving.',true);return;}
        if(item.website&&!Textures.safeURL(item.website)){status('Use an http or https website address.',true);return;}
        item.photo=image;item.placeholder=values.has('placeholder');item.published=event.submitter?.value==='publish';
      }else{
        const item=candidate[tab()].find(x=>x.id===selected);
        for(const name of ['title','artist','date','tags'])item[name]=values.get(name).trim();
        if(!item.title||!item.artist){status('Add a title and artist before saving.',true);return;}
        if(tab()==='shows'){
          if(values.get('end')<=values.get('start')){status('End time must be after start time for this same-day show.',true);return;}
          Object.assign(item,{start:values.get('start'),end:values.get('end'),description:values.get('description').trim(),poster:image,featured:values.has('featured')});
          if(item.featured)candidate.shows.forEach(s=>{if(s.id!==item.id)s.featured=false;});
        }else{
          item.duration=values.get('duration').trim();item.artwork=image;
          const audio=document.getElementById('mix-audio').files[0];
          if(audio){try{await audioFile(item.id,audio);item.audioName=audio.name;}catch{status('Audio could not be stored. Browser storage may be full.',true);return;}}
        }
        item.published=event.submitter?.value==='publish';
      }
      if(!save(candidate)){status('Changes were not saved. Browser storage may be full; try a smaller poster.',true);return;}
      data=candidate;dirty=false;render();status('Saved in this browser. The local website preview is updated.');
    };
    const audioInput=document.getElementById('mix-audio');if(audioInput)audioInput.onchange=()=>{dirty=true;document.getElementById('audio-name').textContent=audioInput.files[0]?.name||current().audioName||'No audio file attached';};
  }
  let lastMode=tab();
  window.addEventListener('hashchange',()=>{
    if(!discard()){history.replaceState(null,'',`#${lastMode}`);return;}
    lastMode=tab();selected=null;dirty=false;data=read();render();
  });
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  const resetDialog=document.getElementById('reset-dialog');
  document.getElementById('reset-content').onclick=()=>resetDialog.showModal();
  document.getElementById('cancel-reset').onclick=()=>resetDialog.close();
  document.getElementById('confirm-reset').onclick=()=>{if(!reset()){toast('Browser storage is unavailable. Examples were not reset.');return;}data=read();selected=null;dirty=false;render();resetDialog.close();toast('Example content restored. Attached audio files were kept.');};
  render();
})();
