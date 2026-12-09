/* Go live: capture a sound card in the browser and broadcast through the relay (or record a local test).
   Needs textures-api.js (and config.js) loaded first. Any design can use it: call TexturesGoLive.mount(element).

   Music needs the browser's voice processing OFF (echo cancellation, noise suppression, auto gain) and real
   stereo. The page shows what the browser actually granted, so a broadcaster can see it before going live.
   Audio goes out as WebM/Opus (Chrome, Edge, Firefox) or MP4/AAC (Safari) at 192 kbps; the relay makes the
   128 kbps MP3 stream. Over a weak connection the browser queues audio rather than lowering quality; the page
   warns when it falls behind. Nothing ever plays automatically. */
(() => {
  const api = () => window.TexturesAPI;
  const SEND_KBPS = 192;
  const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const fmtMB = b => `${(b / 1048576).toFixed(1)} MB`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  function pickType() {
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'];
    return types.find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  }

  function mount(root) {
    const relay = api()?.config?.relayUrl || '';
    // No relay address = sound check only. With one, broadcast (local development uses the relay's DEV_TOKEN).
    const local = !relay;
    root.innerHTML = `
      <section class="golive" aria-labelledby="golive-title">
        <header><h2 id="golive-title">Go live</h2><p class="golive-mode">${local ? 'Sound check mode: nothing is broadcast. Record a test clip to hear how you’ll sound.' : 'Broadcasting through the Textures radio server.'}</p></header>
        <div class="golive-row"><label>Sound input<select id="gl-device" disabled><option>Allow access to list your inputs</option></select></label><button type="button" id="gl-allow">Allow microphone / sound card</button></div>
        <div class="golive-meters" aria-label="Input levels"><div><span>L</span><i id="gl-l"></i></div><div><span>R</span><i id="gl-r"></i></div></div>
        <label class="golive-chan">Channels<select id="gl-chan">
          <option value="stereo">Stereo (left and right as they come in)</option>
          <option value="left">Left input on both sides (mono)</option>
          <option value="right">Right input on both sides (mono)</option></select></label>
        <p class="golive-chanwarn" id="gl-chanwarn" role="alert" hidden></p>
        <ul class="golive-checks" id="gl-checks" aria-live="polite"></ul>
        <label class="golive-title">Show title<input id="gl-title" maxlength="120" placeholder="e.g. Between the grooves"></label>
        <div class="golive-actions"><button type="button" id="gl-start" class="primary" disabled>${local ? 'Record a test' : 'Go live'}</button><button type="button" id="gl-stop" disabled>Stop</button></div>
        <p class="golive-status" id="gl-status" role="status">Not live.</p>
        <div id="gl-result"></div>
        <p class="golive-note">Tip: to broadcast music playing on this computer (Ableton, a DJ app), route it through a virtual device such as BlackHole and pick that input here.</p>
      </section>`;
    const $ = id => root.querySelector(`#${id}`);
    let stream, ctx, raf, recorder, socket, chunks = [], startedAt = 0, sent = 0, tick, ending = false;
    // Channels: a mixer plugged into one input (or a mono cable) only fills one side, and listeners hear the show in
    // one ear (8 Dec 2026). "Left/right on both sides" sends that one input to both. Stereo uses the input as it is.
    const CHAN_KEY = 'textures.golive.channels';
    let chan = 'stereo';
    try { chan = ['left', 'right'].includes(localStorage.getItem(CHAN_KEY)) ? localStorage.getItem(CHAN_KEY) : 'stereo'; } catch { /* private window */ }
    $('gl-chan').value = chan;
    $('gl-chan').onchange = () => { chan = $('gl-chan').value; try { localStorage.setItem(CHAN_KEY, chan); } catch { /* ignore */ } $('gl-chanwarn').hidden = true; heard = [0, 0]; };
    let heard = [0, 0], since = 0;   // when each side last had sound; when the meters started
    // What gets sent: the input as it is, or one side copied to both (through the Web Audio graph).
    function sendStream() {
      if (chan === 'stereo' || !ctx) return stream;
      const src = ctx.createMediaStreamSource(stream);
      const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2), dest = ctx.createMediaStreamDestination();
      const side = chan === 'left' ? 0 : 1;
      src.connect(split);
      split.connect(merge, side, 0); split.connect(merge, side, 1);
      merge.connect(dest);
      return dest.stream;
    }

    const setStatus = (text, warn = false) => { $('gl-status').textContent = text; $('gl-status').classList.toggle('warn', warn); };

    async function open(deviceId) {
      stop(true);
      stream?.getTracks().forEach(t => t.stop());
      stream = await navigator.mediaDevices.getUserMedia({audio: {
        deviceId: deviceId ? {exact: deviceId} : undefined,
        echoCancellation: false, noiseSuppression: false, autoGainControl: false,
        channelCount: {ideal: 2}, sampleRate: {ideal: 48000},
      }});
      // Labels only appear once permission is granted.
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
      const current = stream.getAudioTracks()[0].getSettings().deviceId;
      $('gl-device').innerHTML = devices.map(d => `<option value="${esc(d.deviceId)}" ${d.deviceId === current ? 'selected' : ''}>${esc(d.label || 'Input')}</option>`).join('');
      $('gl-device').disabled = false;
      $('gl-start').disabled = false;
      checks();
      meters();
    }

    function checks() {
      const s = stream.getAudioTracks()[0].getSettings();
      const item = (good, text) => `<li class="${good ? 'good' : 'bad'}">${good ? '✓' : '!'} ${esc(text)}</li>`;
      $('gl-checks').innerHTML = [
        item(s.channelCount === 2, s.channelCount === 2 ? 'Stereo' : `Mono input (${s.channelCount || 1} channel): check the input or browser`),
        item(s.echoCancellation === false, s.echoCancellation === false ? 'Echo cancellation off' : 'Echo cancellation is on: music will sound processed'),
        item(s.noiseSuppression === false, s.noiseSuppression === false ? 'Noise suppression off' : 'Noise suppression is on'),
        item(s.autoGainControl === false, s.autoGainControl === false ? 'Automatic gain off' : 'Automatic gain is on: levels will pump'),
        item(true, `${s.sampleRate ? `${(s.sampleRate / 1000).toFixed(1)} kHz` : 'Sample rate unknown'} · sends ${SEND_KBPS} kbps (${pickType().split(';')[0] || 'no recorder'})`),
      ].join('');
    }

    function meters() {
      cancelAnimationFrame(raf);
      ctx?.close();
      ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const split = ctx.createChannelSplitter(2);
      src.connect(split);
      const an = [0, 1].map(i => { const a = ctx.createAnalyser(); a.fftSize = 1024; split.connect(a, i); return a; });
      const buf = new Float32Array(1024);
      const bars = [$('gl-l'), $('gl-r')];
      since = Date.now(); heard = [0, 0];
      const draw = () => {
        an.forEach((a, i) => {
          a.getFloatTimeDomainData(buf);
          let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v));
          const db = 20 * Math.log10(peak || 1e-6);
          if (db > -50) heard[i] = Date.now();
          bars[i].style.width = `${Math.max(0, Math.min(100, (db + 60) / 60 * 100))}%`;
          bars[i].classList.toggle('hot', db > -1);
        });
        // One side has had sound for a while and the other none: warn (only in Stereo; the mono options fix it).
        const now = Date.now(), quiet = i => now - heard[i] > 4000 && now - since > 4000, loud = i => now - heard[i] < 1000;
        const lone = chan === 'stereo' ? (loud(0) && quiet(1) ? 'left' : loud(1) && quiet(0) ? 'right' : '') : '';
        const w = $('gl-chanwarn');
        if (lone && w.hidden) {
          w.innerHTML = `Only the <b>${lone}</b> side has sound: listeners would hear the show in one ear. Check the cables and the sound card's inputs, or <button type="button" id="gl-fix">Use the ${lone} input on both sides</button>`;
          w.hidden = false;
          w.querySelector('#gl-fix').onclick = () => { $('gl-chan').value = lone; $('gl-chan').onchange(); setStatus(recorder?.state === 'recording' && !local ? `Changed to ${lone} on both sides: it takes effect if you stop and go live again.` : `Sending the ${lone} input on both sides.`); };
        } else if (!lone && !w.hidden && chan === 'stereo' && loud(0) && loud(1)) w.hidden = true;
        raf = requestAnimationFrame(draw);
      };
      draw();
    }

    function start() {
      const type = pickType();
      if (!type) { setStatus('This browser can’t record audio. Try Chrome or Safari.', true); return; }
      chunks = []; sent = 0; ending = false; startedAt = Date.now();
      if (local) recorder = new MediaRecorder(sendStream(), {mimeType: type, audioBitsPerSecond: SEND_KBPS * 1000});
      $('gl-result').innerHTML = '';
      if (local) {
        recorder.ondataavailable = e => { if (e.data.size) { chunks.push(e.data); sent += e.data.size; } };
        recorder.onstop = () => {
          const blob = new Blob(chunks, {type});
          const url = URL.createObjectURL(blob);
          $('gl-result').innerHTML = `<p>Test recording (${fmtTime(Date.now() - startedAt)}, ${fmtMB(blob.size)}). Press play to listen; nothing plays by itself.</p><audio controls src="${url}"></audio><p><a download="textures-sound-check.${type.includes('mp4') ? 'm4a' : 'webm'}" href="${url}">Download the test clip</a></p>`;
        };
        recorder.start(1000);
        live(true, 'Recording a test…');
        return;
      }
      // Live: the access token travels in the WebSocket protocol header, not the address.
      const token = api().accessToken() || (api().mode === 'local' ? 'local-dev' : '');
      if (!token) { setStatus('Please sign in with a broadcaster account first.', true); return; }
      attempts = 0;
      keepAwake(true);
      connect(false);
    }

    // One connection to the radio server. If it drops, the server holds the show for two minutes; we reconnect
    // (sooner when the computer comes back online) and carry on. Each connection gets a fresh recorder, because the
    // server needs the start of a new audio stream.
    const GIVE_UP_MS = 110_000;
    let attempts = 0, retryTimer = null, droppedAt = 0;
    function connect(resuming) {
      clearTimeout(retryTimer);
      const token = api().accessToken() || (api().mode === 'local' ? 'local-dev' : '');
      const title = $('gl-title').value.trim();
      const type = pickType();
      recorder = new MediaRecorder(sendStream(), {mimeType: type, audioBitsPerSecond: SEND_KBPS * 1000});
      const ws = new WebSocket(`${relay.replace(/^http/, 'ws')}/live${title ? `?title=${encodeURIComponent(title)}` : ''}${resuming ? `${title ? '&' : '?'}resume=1` : ''}`, ['textures', token]);
      socket = ws;
      ws.binaryType = 'arraybuffer';
      if (!resuming) setStatus('Connecting to the radio server…');
      const rec = recorder;
      ws.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.type === 'live') {
          rec.start(1000);
          attempts = 0; droppedAt = 0;
          live(true, m.resumed ? 'Reconnected. You’re live again.' : 'You’re live.');
        }
        if (m.type === 'retry') { /* the server asks us to reconnect; onclose does it */ }
      };
      rec.ondataavailable = async e => {
        if (!e.data.size || ws.readyState !== 1 || socket !== ws) return;
        ws.send(await e.data.arrayBuffer());
        sent += e.data.size;
      };
      ws.onclose = e => {
        if (socket !== ws) return;
        if (rec.state === 'recording') rec.stop();
        // Finished on purpose, refused (signed out, no permission, someone else on air), or ended by the server: stop.
        const final = ending || e.code === 1000 || (e.code >= 4400 && e.code < 4600);
        if (final) {
          keepAwake(false);
          live(false, ending ? 'Broadcast ended. The recording will appear in Recent mixes as a draft.' : (e.reason || 'The connection to the radio server closed.'), !ending && e.code !== 1000);
          return;
        }
        // Dropped: listeners hear the standby loop; try again with short waits, then every 10 s, for up to ~2 min.
        if (!droppedAt) droppedAt = Date.now();
        if (Date.now() - droppedAt > GIVE_UP_MS) {
          keepAwake(false);
          live(false, 'Couldn’t reconnect in time, so the show has ended. Press Go live to start again. Your recording is kept.', true);
          return;
        }
        const wait = [1000, 2000, 3000, 5000][attempts] ?? 10_000;
        attempts++;
        reconnecting(`Connection lost. Listeners hear the standby loop. Reconnecting${attempts > 1 ? ` (try ${attempts})` : ''}…`);
        retryTimer = setTimeout(() => connect(true), navigator.onLine === false ? 10_000 : wait);
      };
    }
    // Back online: don't wait for the next try.
    window.addEventListener('online', () => { if (droppedAt && !ending) connect(true); });
    function reconnecting(text) {
      $('gl-start').disabled = true; $('gl-stop').disabled = false; $('gl-device').disabled = true;
      clearInterval(tick);
      setStatus(text, true);
    }
    // Keep the screen (and so the laptop) awake while live, where the browser allows it.
    let wakeLock = null;
    async function keepAwake(on) {
      try {
        if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
        if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
      } catch { /* not allowed here; fine */ }
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && $('gl-stop') && !$('gl-stop').disabled) keepAwake(true); });

    function live(on, text, warn = false) {
      $('gl-start').disabled = on; $('gl-stop').disabled = !on; $('gl-device').disabled = on; $('gl-chan').disabled = on;
      setStatus(text, warn);
      clearInterval(tick);
      if (on) tick = setInterval(() => {
        // About three seconds of audio waiting to leave this computer: the upload is too slow.
        const behind = socket ? socket.bufferedAmount / (SEND_KBPS * 125) : 0;
        setStatus(`${local ? 'Recording' : 'Live'} · ${fmtTime(Date.now() - startedAt)} · ${fmtMB(sent)} sent${behind > 3 ? ` · ${behind.toFixed(0)} s behind: the upload is struggling` : ''}`, behind > 3);
      }, 1000);
    }

    function stop(silent = false) {
      ending = true;
      if (droppedAt) { clearTimeout(retryTimer); droppedAt = 0; keepAwake(false); live(false, 'Stopped while reconnecting. The show ends on the server shortly; the recording is kept.'); }
      if (recorder?.state === 'recording') recorder.stop();
      if (socket && socket.readyState === 1) { setTimeout(() => socket.send('end'), 300); }
      if (!silent && local) live(false, 'Test finished.');
    }

    $('gl-allow').onclick = async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setStatus('This browser can’t use sound inputs here (it needs https or localhost).', true); return; }
      try { await open(); $('gl-allow').hidden = true; } catch (e) { setStatus(e.name === 'NotAllowedError' ? 'Access was blocked. Allow the microphone for this site in the browser settings.' : `Couldn’t open the input: ${e.message}`, true); }
    };
    $('gl-device').onchange = () => open($('gl-device').value).catch(e => setStatus(`Couldn’t switch input: ${e.message}`, true));
    $('gl-start').onclick = start;
    $('gl-stop').onclick = () => stop();
    window.addEventListener('beforeunload', e => { if (recorder?.state === 'recording' && !local) { e.preventDefault(); e.returnValue = ''; } });
    return {stop};
  }

  window.TexturesGoLive = {mount, pickType};
})();
