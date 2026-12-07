window.MikuApp = {
  isTalking: false,
  isListening: false,
  isMediaPlaying: false,
  isNightMode: false,
  nightPreference: localStorage.getItem('miku_night_mode') || 'auto',
  ytApiKey: localStorage.getItem('miku_yt_key') || '',
  currentMood: 'neutral',
  moodUntil: 0,
  autoWake: true,
  isAwake: false,
  awakeTimer: null,
  statusEl: document.getElementById('status'),
  voiceSelect: document.getElementById('voiceSelect'),
  btnNight: document.getElementById('btnNight'),
  holoClockTime: document.getElementById('holoClockTime'),
  holoClockDate: document.getElementById('holoClockDate'),
  mediaBar: document.getElementById('mediaBar'),
  ytBox: document.getElementById('ytBox'),
  mediaLabel: document.getElementById('mediaLabel'),
  btnMediaPause: document.getElementById('btnMediaPause'),
  audioPlayer: document.getElementById('audioPlayer'),
  ytPlayer: null,
  ytReady: false,
  pendingYtVideoId: null,
  pendingYtPlaylistQuery: null,
  playlist: [],
  playlistIndex: 0,
  mediaMode: 'none',
  voices: [],
  speakFallbackTimer: null
};

const M = window.MikuApp;

function setStatus(txt) {
  if (M.statusEl) M.statusEl.textContent = txt;
}

function setMood(mood, durationMs) {
  M.currentMood = mood;
  M.moodUntil = durationMs ? (performance.now() + durationMs) : 0;
}

function updateHoloClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  if (M.holoClockTime) M.holoClockTime.textContent = hh + ':' + mm;
  if (M.holoClockDate) {
    M.holoClockDate.textContent = now.toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long'
    });
  }
  if (M.nightPreference === 'auto') {
    const h = now.getHours();
    applyNightState(h >= 23 || h < 7, false);
  }
}

function applyNightState(active, updateLabel) {
  M.isNightMode = active;
  document.body.classList.toggle('night-mode', active);
  if (M.btnNight) {
    M.btnNight.classList.toggle('night-active', active);
    if (updateLabel !== false) {
      if (M.nightPreference === 'auto') {
        M.btnNight.textContent = active ? 'Nuit: Auto (ON)' : 'Nuit: Auto';
      } else {
        M.btnNight.textContent = active ? 'Nuit: ON' : 'Nuit: OFF';
      }
    }
  }
  if (typeof window.updateSceneLighting === 'function') {
    window.updateSceneLighting(active);
  }
}

M.btnNight.addEventListener('click', () => {
  if (M.nightPreference === 'auto') M.nightPreference = 'on';
  else if (M.nightPreference === 'on') M.nightPreference = 'off';
  else M.nightPreference = 'auto';

  localStorage.setItem('miku_night_mode', M.nightPreference);
  if (M.nightPreference === 'on') applyNightState(true, true);
  else if (M.nightPreference === 'off') applyNightState(false, true);
  else {
    const h = new Date().getHours();
    applyNightState(h >= 23 || h < 7, true);
  }
});

updateHoloClock();
setInterval(updateHoloClock, 1000);
if (M.nightPreference === 'on') applyNightState(true, true);
else if (M.nightPreference === 'off') applyNightState(false, true);

function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const all = window.speechSynthesis.getVoices();
  if (!all.length) return;
  const fr = all.filter(v => v.lang && v.lang.toLowerCase().startsWith('fr'));
  M.voices = fr.length ? fr : all;
  M.voiceSelect.innerHTML = '';
  M.voices.forEach((v, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = v.name;
    M.voiceSelect.appendChild(opt);
  });
  const best = M.voices.findIndex(v => /amelie|denise|julie|hortense|celine|google|natural|female/i.test(v.name));
  if (best >= 0) M.voiceSelect.value = best;
}
if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function speak(text, mood) {
  if (!text) return;
  if (mood) setMood(mood, 5000);
  setStatus('Miku : ' + text);
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    clearTimeout(M.speakFallbackTimer);
    const u = new SpeechSynthesisUtterance(text);
    const chosen = M.voices[parseInt(M.voiceSelect.value, 10)];
    if (chosen) u.voice = chosen;
    u.lang = 'fr-FR';
    u.pitch = M.isNightMode ? 1.12 : 1.25;
    u.rate = M.isNightMode ? 0.96 : 1.05;
    u.volume = M.isNightMode ? 0.55 : 1.0;

    u.onstart = () => {
      M.isTalking = true;
      if (M.isMediaPlaying) setMediaVolume(15);
    };
    const finishSpeech = () => {
      M.isTalking = false;
      clearTimeout(M.speakFallbackTimer);
      if (M.isMediaPlaying) setMediaVolume(100);
    };
    u.onend = finishSpeech;
    u.onerror = finishSpeech;

    M.speakFallbackTimer = setTimeout(() => {
      if (M.isTalking) finishSpeech();
    }, Math.max(3000, text.length * 85));

    window.speechSynthesis.speak(u);
  } catch (e) {
    M.isTalking = false;
  }
}

document.getElementById('btnYtKey').addEventListener('click', () => {
  const k = prompt('Cle API YouTube Data v3 (laisser vide pour mode auto sans cle) :', M.ytApiKey);
  if (k !== null) {
    M.ytApiKey = k.trim();
    localStorage.setItem('miku_yt_key', M.ytApiKey);
    speak(M.ytApiKey ? 'Cle YouTube enregistree.' : 'Mode YouTube sans cle active.', 'happy');
  }
});

(function loadYouTubeAPI() {
  const tag = document.createElement('script');
  tag.src = 'https://youtube.com';
  document.head.appendChild(tag);
})();

window.onYouTubeIframeAPIReady = function () {
  M.ytPlayer = new YT.Player('ytPlayer', {
    height: '200', width: '200',
    playerVars: { autoplay: 1, controls: 1, playsinline: 1, rel: 0 },
    events: {
      onReady: () => {
        M.ytReady = true;
        if (M.pendingYtVideoId) {
          const id = M.pendingYtVideoId;
          M.pendingYtVideoId = null;
          playYouTubeVideoId(id);
        } else if (M.pendingYtPlaylistQuery) {
          const q = M.pendingYtPlaylistQuery;
          M.pendingYtPlaylistQuery = null;
          playYouTubeQuery(q);
        }
      },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.PLAYING) {
          M.isMediaPlaying = true;
          M.btnMediaPause.textContent = 'Pause';
          if (M.isTalking) setMediaVolume(15);
        } else if (e.data === YT.PlayerState.PAUSED) {
          M.isMediaPlaying = false;
          M.btnMediaPause.textContent = 'Lire';
        } else if (e.data === YT.PlayerState.ENDED) {
          playNextTrack();
        }
      }
    }
  });
};

function setMediaVolume(pct) {
  if (M.mediaMode === 'youtube' && M.ytReady && M.ytPlayer && M.ytPlayer.setVolume) {
    M.ytPlayer.setVolume(pct);
  } else if (M.mediaMode === 'audio') {
    M.audioPlayer.volume = Math.max(0, Math.min(1, pct / 100));
  }
}

function stopMedia(silent) {
  M.isMediaPlaying = false;
  M.mediaMode = 'none';
  M.playlist = [];
  M.mediaBar.classList.remove('show');
  M.ytBox.classList.remove('show');
  try {
    if (M.ytReady && M.ytPlayer && M.ytPlayer.stopVideo) M.ytPlayer.stopVideo();
  } catch (e) {}
  M.audioPlayer.pause();
  M.audioPlayer.removeAttribute('src');
  if (!silent) speak('Musique arretee.', 'neutral');
}

function extractYouTubeId(text) {
  const m = text.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function playYouTubeVideoId(videoId, label) {
  stopMedia(true);
  M.mediaMode = 'youtube';
  M.mediaBar.classList.add('show');
  M.ytBox.classList.add('show');
  M.mediaLabel.textContent = label || ('YouTube : ' + videoId);
  if (M.ytReady && M.ytPlayer) {
    M.ytPlayer.loadVideoById(videoId);
    M.ytPlayer.setVolume(100);
    M.isMediaPlaying = true;
  } else {
    M.pendingYtVideoId = videoId;
  }
}

async function playYouTubeQuery(query) {
  stopMedia(true);
  M.mediaMode = 'youtube';
  M.mediaBar.classList.add('show');
  M.ytBox.classList.add('show');
  M.mediaLabel.textContent = 'YT : ' + query;

  if (M.ytApiKey) {
    try {
      const url = 'https://googleapis.com'
        + encodeURIComponent(query) + '&key=' + encodeURIComponent(M.ytApiKey);
      const r = await fetch(url);
      const d = await r.json();
      if (d.items && d.items.length) {
        M.playlist = d.items.map(it => ({
          id: it.id.videoId,
          title: it.snippet.title
        }));
        M.playlistIndex = 0;
        playYouTubeVideoId(M.playlist[0].id, M.playlist[0].title);
        return true;
      }
    } catch (e) {}
  }

  if (M.ytReady && M.ytPlayer && M.ytPlayer.loadPlaylist) {
    M.ytPlayer.loadPlaylist({ listType: 'search', list: query });
    M.ytPlayer.setVolume(100);
    M.isMediaPlaying = true;
    return true;
  } else {
    M.pendingYtPlaylistQuery = query;
    return true;
  }
}

async function playAudiusOrRadio(query) {
  stopMedia(true);
  M.mediaMode = 'audio';
  M.mediaBar.classList.add('show');
  M.ytBox.classList.remove('show');
  M.mediaLabel.textContent = 'Recherche : ' + query;

  try {
    const r = await fetch('https://audius.co' + encodeURIComponent(query) + '&app_name=GateboxMiku');
    const d = await r.json();
    if (d.data && d.data.length) {
      M.playlist = d.data.slice(0, 8).map(t => ({
        url: 'https://audius.co' + t.id + '/stream?app_name=GateboxMiku',
        title: t.title + ' - ' + (t.user ? t.user.name : '')
      }));
      M.playlistIndex = 0;
      startAudioTrack(0);
      return true;
    }
  } catch (e) {}

  try {
    const r2 = await fetch('https://radio-browser.info' + encodeURIComponent(query) + '?limit=5&hidebroken=true');
    const d2 = await r2.json();
    if (d2 && d2.length) {
      M.playlist = d2.map(s => ({ url: s.url_resolved || s.url, title: s.name }));
      M.playlistIndex = 0;
      startAudioTrack(0);
      return true;
    }
  } catch (e) {}

  stopMedia(true);
return false;
}
function startAudioTrack(idx) {
if (!M.playlist.length) return;
M.playlistIndex = idx % M.playlist.length;
const item = M.playlist[M.playlistIndex];
M.mediaLabel.textContent = item.title;
M.audioPlayer.src = item.url;
M.audioPlayer.volume = 1.0;
M.audioPlayer.play().then(() => {
M.isMediaPlaying = true;
M.btnMediaPause.textContent = 'Pause';
}).catch(() => {
playNextTrack();
});
}
function playNextTrack() {
if (M.mediaMode === 'youtube') {
if (M.playlist.length > 1) {
M.playlistIndex = (M.playlistIndex + 1) % M.playlist.length;
const it = M.playlist[M.playlistIndex];
playYouTubeVideoId(it.id, it.title);
} else if (M.ytReady && M.ytPlayer && M.ytPlayer.nextVideo) {
M.ytPlayer.nextVideo();
}
} else if (M.mediaMode === 'audio' && M.playlist.length > 1) {
startAudioTrack(M.playlistIndex + 1);
}
}
M.audioPlayer.addEventListener('ended', playNextTrack);
M.audioPlayer.addEventListener('error', playNextTrack);
M.btnMediaPause.addEventListener('click', () => {
if (M.mediaMode === 'youtube' && M.ytReady && M.ytPlayer) {
if (M.isMediaPlaying) M.ytPlayer.pauseVideo();
else M.ytPlayer.playVideo();
} else if (M.mediaMode === 'audio') {
if (M.isMediaPlaying) {
M.audioPlayer.pause();
M.isMediaPlaying = false;
M.btnMediaPause.textContent = 'Lire';
} else {
M.audioPlayer.play();
M.isMediaPlaying = true;
M.btnMediaPause.textContent = 'Pause';
}
}
});
document.getElementById('btnMediaNext').addEventListener('click', playNextTrack);
document.getElementById('btnMediaStop').addEventListener('click', () => stopMedia(false));
async function getWeather(city) {
try {
const place = city || 'Paris';
const geo = await fetch('open-meteo.com' + encodeURIComponent(place) + '&count=1&language=fr');
const gData = await geo.json();
if (!gData.results || !gData.results.length) {
speak('Je ne trouve pas la ville ' + place + '.', 'sad');
return;
}
const loc = gData.results[0];
const w = await fetch('open-meteo.com' + loc.latitude + '&longitude=' + loc.longitude + '&current_weather=true');
const wData = await w.json();
const cur = wData.current_weather;
const codes = {
0: 'ciel degage', 1: 'globalement degage', 2: 'partiellement nuageux', 3: 'couvert',
45: 'brouillard', 51: 'bruine legere', 61: 'pluie faible', 63: 'pluie moderee',
65: 'forte pluie', 71: 'neige faible', 80: 'averses', 95: 'orage'
};
const desc = codes[cur.weathercode] || 'temps variable';
speak('A ' + loc.name + ', il fait ' + Math.round(cur.temperature) + ' degres avec un ' + desc + '.', 'happy');
} catch (e) {
speak('Impossible de recuperer la meteo pour le moment.', 'sad');
}
}
async function askWiki(query) {
try {
const s = await fetch('wikipedia.org' + encodeURIComponent(query) + '&format=json&origin=*');
const sData = await s.json();
if (!sData.query || !sData.query.search.length) return null;
const title = sData.query.search[0].title;
const sum = await fetch('wikipedia.org' + encodeURIComponent(title));
const sumData = await sum.json();
if (sumData.extract) {
return sumData.extract.split('. ').slice(0, 2).join('. ') + '.';
}
} catch (e) {}
return null;
}