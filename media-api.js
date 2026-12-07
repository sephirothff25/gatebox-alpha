const stage = document.getElementById('stage');
const voiceSelect = document.getElementById('voiceSelect');
const sayInput = document.getElementById('sayInput');
const btnAuto = document.getElementById('btnAuto');
const btnYtKey = document.getElementById('btnYtKey');
const btnNight = document.getElementById('btnNight');
const holoClockTime = document.getElementById('holoClockTime');
const holoClockDate = document.getElementById('holoClockDate');

const mediaBar = document.getElementById('mediaBar');
const ytBox = document.getElementById('ytBox');
const mediaLabel = document.getElementById('mediaLabel');
const btnMediaPause = document.getElementById('btnMediaPause');
const btnMediaNext = document.getElementById('btnMediaNext');
const btnMediaStop = document.getElementById('btnMediaStop');
const audioPlayer = document.getElementById('audioPlayer');

let ytApiKey = localStorage.getItem('miku_yt_api_key') || '';
if (ytApiKey) btnYtKey.classList.add('active');

btnYtKey.addEventListener('click', () => {
  const val = prompt('Collez votre cle API YouTube Data v3 (optionnel, vide pour effacer) :', ytApiKey);
  if (val !== null) {
    ytApiKey = val.trim();
    localStorage.setItem('miku_yt_api_key', ytApiKey);
    btnYtKey.classList.toggle('active', Boolean(ytApiKey));
    statusEl.textContent = ytApiKey ? 'Cle API YouTube enregistree' : 'Cle API YouTube effacee';
  }
});

let isSpeaking = false;
let isListening = false;
let isMusicPlaying = false;
let userPausedMedia = false;
let activeMediaType = '';
let isDucked = false;
let duckRestoreTimer = null;
let autoStandby = true;
let recognition = null;
let restartTimer = null;
let interimCommitTimer = null;
let lastTranscriptCaptured = '';
let availableVoices = [];
let awakeUntil = 0;

let isNightMode = false;
let nightPreference = localStorage.getItem('miku_night_mode') || 'auto';

let currentAnim = null;
let animStartTime = 0;
let animDuration = 0;
let nextIdleAnimTime = 6.0;
let lastIdlePick = '';

function triggerAnimation(name, durationSec = 2.4) {
  currentAnim = name;
  animStartTime = performance.now() / 1000;
  animDuration = durationSec;
}

// =========================================================
// HORLOGE HOLOGRAPHIQUE & MODE NUIT (23H - 07H / MANUEL)
// =========================================================
function applyNightState(active, updateLabel) {
  isNightMode = active;
  document.body.classList.toggle('night-mode', active);
  if (btnNight) {
    btnNight.classList.toggle('night-active', active);
    if (updateLabel !== false) {
      if (nightPreference === 'auto') {
        btnNight.textContent = active ? 'Nuit: Auto (ON)' : 'Nuit: Auto';
      } else {
        btnNight.textContent = active ? 'Nuit: ON' : 'Nuit: OFF';
      }
    }
  }
  if (typeof window.updateSceneLighting === 'function') {
    window.updateSceneLighting(active);
  }
}

function updateHoloClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  if (holoClockTime) holoClockTime.textContent = hh + ':' + mm;
  if (holoClockDate) {
    holoClockDate.textContent = now.toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long'
    });
  }
  if (nightPreference === 'auto') {
    const h = now.getHours();
    applyNightState(h >= 23 || h < 7, true);
  }
}

if (btnNight) {
  btnNight.addEventListener('click', () => {
    if (nightPreference === 'auto') nightPreference = 'on';
    else if (nightPreference === 'on') nightPreference = 'off';
    else nightPreference = 'auto';

    localStorage.setItem('miku_night_mode', nightPreference);
    if (nightPreference === 'on') applyNightState(true, true);
    else if (nightPreference === 'off') applyNightState(false, true);
    else {
      const h = new Date().getHours();
      applyNightState(h >= 23 || h < 7, true);
    }
  });
}

updateHoloClock();
setInterval(updateHoloClock, 1000);
if (nightPreference === 'on') applyNightState(true, true);
else if (nightPreference === 'off') applyNightState(false, true);

// =========================================================
// GESTION DU VOLUME (ATTENUATION A 10% SUR MOT-CLE "MIKU")
// =========================================================
function setMediaVolumePercent(pct) {
  const clamped = Math.max(0, Math.min(100, pct));
  try {
    audioPlayer.volume = clamped / 100;
  } catch (e) {}

  if (ytPlayer && typeof ytPlayer.setVolume === 'function') {
    try { ytPlayer.setVolume(clamped); } catch (e) {}
  }
}

function duckMediaVolume(durationMs = 10000) {
  isDucked = true;
  setMediaVolumePercent(10);
  if (duckRestoreTimer) clearTimeout(duckRestoreTimer);
  duckRestoreTimer = setTimeout(() => {
    if (!isSpeaking && Date.now() >= awakeUntil) {
      restoreMediaVolume();
    }
  }, durationMs);
}

function restoreMediaVolume() {
  isDucked = false;
  if (duckRestoreTimer) {
    clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }
  setMediaVolumePercent(100);
}

// =========================================================
// 1. SYNTHESE VOCALE AIGUE & CRISTALLINE
// =========================================================
function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const all = window.speechSynthesis.getVoices() || [];
  const fr = all.filter(v => v.lang && v.lang.toLowerCase().includes('fr'));
  availableVoices = fr.length ? fr : all;

  const prev = voiceSelect.value;
  voiceSelect.innerHTML = '';
  if (!availableVoices.length) {
    const opt = document.createElement('option');
    opt.value = '-1';
    opt.textContent = 'Voix Miku';
    voiceSelect.appendChild(opt);
    return;
  }
  availableVoices.forEach((v, idx) => {
    const opt = document.createElement('option');
    opt.value = idx;
    opt.textContent = v.name.replace('Google ', '').replace('fran\u00e7ais', 'FR');
    voiceSelect.appendChild(opt);
  });
  if (prev && availableVoices[prev]) {
    voiceSelect.value = prev;
  } else {
    const gIdx = availableVoices.findIndex(v => v.name.toLowerCase().includes('google'));
    if (gIdx >= 0) voiceSelect.value = gIdx;
  }
}

if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function stopSpeechRecognition() {
  if (restartTimer) {
    clearTimeout(restartTimer);
    restartTimer = null;
  }
  if (interimCommitTimer) {
    clearTimeout(interimCommitTimer);
    interimCommitTimer = null;
  }
  lastTranscriptCaptured = '';
  if (recognition) {
    try {
      recognition.onend = null;
      recognition.onerror = null;
      recognition.abort();
    } catch (e) {}
    recognition = null;
  }
  isListening = false;
}

function finishSpeaking(keepAwakeAfter) {
  isSpeaking = false;
  if (!keepAwakeAfter) {
    awakeUntil = 0;
    restoreMediaVolume();
  } else {
    duckMediaVolume(10000);
  }
  if (autoStandby && typeof startStandbyMic === 'function') {
    startStandbyMic();
  }
}

function splitSentencesSimple(text) {
  const out = [];
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    cur += ch;
    if (ch === '.' || ch === '!' || ch === '?' || ch === ';' || ch === ':') {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.length ? out : [text];
}

function speakFrench(text, keepAwakeAfter = false) {
  statusEl.textContent = text;
  isSpeaking = true;
  setMediaVolumePercent(10);
  stopSpeechRecognition();
  const fallbackMs = Math.max(3000, text.length * 90);
  const stopTimer = setTimeout(() => {
    finishSpeaking(keepAwakeAfter);
  }, fallbackMs);
  if (!('speechSynthesis' in window)) {
    statusEl.textContent = 'Synthese vocale non supportee';
    return;
  }
  try {
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    const segments = splitSentencesSimple(text);
    const idx = parseInt(voiceSelect.value, 10);
    const chosenVoice = (idx >= 0 && availableVoices[idx]) ? availableVoices[idx] : null;
    let currentIdx = 0;
    function speakNextSegment() {
      if (currentIdx >= segments.length) {
        clearTimeout(stopTimer);
        finishSpeaking(keepAwakeAfter);
        return;
      }
      const clean = segments[currentIdx++];
      if (!clean) { speakNextSegment(); return; }
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'fr-FR';
      u.rate = isNightMode ? 0.96 : 1.02;
      u.pitch = isNightMode ? 1.24 : 1.38;
      u.volume = isNightMode ? 0.60 : 1.0;
      if (chosenVoice) u.voice = chosenVoice;
      u.onstart = () => { isSpeaking = true; };
      u.onend = () => {
        const lastChar = clean.slice(-1);
        const isEndSentence = (lastChar === '.' || lastChar === '!' || lastChar === '?');
        const pauseMs = isEndSentence ? 300 : 140;
        if (currentIdx < segments.length) {
          setTimeout(speakNextSegment, pauseMs);
        } else {
          clearTimeout(stopTimer);
          finishSpeaking(keepAwakeAfter);
        }
      };
      u.onerror = () => {
        clearTimeout(stopTimer);
        finishSpeaking(keepAwakeAfter);
      };
      window.speechSynthesis.speak(u);
    }
    speakNextSegment();
  } catch (e) {
    clearTimeout(stopTimer);
    finishSpeaking(keepAwakeAfter);
  }
}

// =========================================================
// 2. OUTILS RESEAU & TEXTE (SANS REGEX COMPLEXES)
// =========================================================
function buildApiUrl(hostParts, path, paramsObj) {
  const host = hostParts.join('.');
  const base = ['https:/', host, path].join('/');
  const usp = new URLSearchParams();
  for (const k in paramsObj) {
    if (Object.prototype.hasOwnProperty.call(paramsObj, k)) {
      usp.set(k, String(paramsObj[k]));
    }
  }
  return base + String.fromCharCode(63) + usp.toString();
}

function normalizePlain(str) {
let s = str.toLowerCase();
if (s.normalize) {
s = s.normalize('NFD');
}
let out = '';
const punct = String.fromCharCode(63, 33, 46, 44, 59, 58, 39, 34, 40, 41, 91, 93, 123, 125);
for (let i = 0; i < s.length; i++) {
const code = s.charCodeAt(i);
if (code >= 0x0300 && code <= 0x036f) continue;
const ch = s.charAt(i);
out += (punct.indexOf(ch) !== -1) ? ' ' : ch;
}
return out.trim();
}
function removeStopWords(rawText, stopList) {
const words = normalizePlain(rawText).split(' ');
const kept = [];
for (let i = 0; i < words.length; i++) {
const w = words[i].trim();
if (w && stopList.indexOf(w) === -1) {
kept.push(w);
}
}
return kept.join(' ').trim();
}
function getJsonXHR(url) {
return new Promise((resolve, reject) => {
const xhr = new XMLHttpRequest();
xhr.open('GET', url, true);
xhr.timeout = 8000;
xhr.onload = function() {
if (xhr.status >= 200 && xhr.status < 300) {
try {
resolve(JSON.parse(xhr.responseText));
} catch (e) {
reject(new Error('JSON invalide'));
}
} else {
reject(new Error('HTTP ' + xhr.status));
}
};
xhr.onerror = function() { reject(new Error('Reseau XHR')); };
xhr.ontimeout = function() { reject(new Error('Timeout XHR')); };
xhr.send();
});
}
// =========================================================
// 3. LECTEUR YOUTUBE INTEGRE (200x200 MIN) + ANTI-PAUSE
// =========================================================
let ytPlayer = null;
let ytPlaylistIds = [];
let ytPlaylistIdx = 0;
let pendingYtAction = null;
function loadYouTubeApi() {
if (document.getElementById('ytApiScript')) return;
const tag = document.createElement('script');
tag.id = 'ytApiScript';
tag.src = ['https:/', 'youtube.com', 'iframe_api'].join('/');
document.head.appendChild(tag);
}
window.onYouTubeIframeAPIReady = function() {
ytPlayer = new YT.Player('ytPlayer', {
height: '200',
width: '200',
playerVars: {
autoplay: 1,
controls: 1,
rel: 0,
playsinline: 1
},
events: {
onReady: function() {
if (pendingYtAction) {
const fn = pendingYtAction;
pendingYtAction = null;
fn();
}
},
onStateChange: function(ev) {
if (ev.data === YT.PlayerState.PLAYING) {
userPausedMedia = false;
isMusicPlaying = true;
btnMediaPause.textContent = 'Pause';
setMediaVolumePercent(isDucked || isSpeaking ? 10 : 100);
try {
const vData = ytPlayer.getVideoData();
if (vData && vData.title) {
mediaLabel.textContent = vData.title;
}
} catch (e) {}
if (autoStandby && !isSpeaking && typeof startStandbyMic === 'function') startStandbyMic();
} else if (ev.data === YT.PlayerState.PAUSED) {
if (!userPausedMedia && activeMediaType === 'youtube') {
setTimeout(() => {
if (!userPausedMedia && activeMediaType === 'youtube' && ytPlayer && typeof ytPlayer.playVideo === 'function') {
try { ytPlayer.playVideo(); } catch (e) {}
}
}, 150);
} else {
isMusicPlaying = false;
btnMediaPause.textContent = 'Lire';
if (autoStandby && !isSpeaking && typeof startStandbyMic === 'function') startStandbyMic();
}
} else if (ev.data === YT.PlayerState.ENDED) {
playNextYtInQueue();
}
},
onError: function() {
if (ytPlaylistIds.length > 1 && ytPlaylistIdx + 1 < ytPlaylistIds.length) {
statusEl.textContent = 'Video restreinte, essai de la suivante (' + (ytPlaylistIdx + 2) + '/' + ytPlaylistIds.length + ')...';
playNextYtInQueue();
} else {
statusEl.textContent = 'Aucune video sans restriction disponible pour ce titre.';
isMusicPlaying = false;
if (autoStandby && !isSpeaking && typeof startStandbyMic === 'function') startStandbyMic();
}
}
}
});
};
function playNextYtInQueue() {
if (ytPlaylistIdx + 1 < ytPlaylistIds.length) {
ytPlaylistIdx++;
userPausedMedia = false;
const nextId = ytPlaylistIds[ytPlaylistIdx];
if (ytPlayer && typeof ytPlayer.loadVideoById === 'function') {
ytPlayer.loadVideoById(nextId);
}
} else {
isMusicPlaying = false;
btnMediaPause.textContent = 'Lire';
if (autoStandby && !isSpeaking && typeof startStandbyMic === 'function') startStandbyMic();
}
}
function isValidYtId(s) {
if (!s || s.length !== 11) return false;
const ok = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
for (let i = 0; i < 11; i++) {
if (ok.indexOf(s.charAt(i)) === -1) return false;
}
return true;
}
function extractYouTubeId(text) {
const trimmed = text.trim();
if (isValidYtId(trimmed)) return trimmed;
const markers = ['v=', 'youtu.be/', 'embed/', 'shorts/'];
for (let i = 0; i < markers.length; i++) {
const idx = trimmed.indexOf(markers[i]);
if (idx !== -1) {
const cand = trimmed.slice(idx + markers[i].length, idx + markers[i].length + 11);
if (isValidYtId(cand)) return cand;
}
}
return null;
}
async function searchYouTubeEmbeddableIds(query) {
const foundIds = [];
if (ytApiKey) {
try {
const apiUrl = buildApiUrl(['www', 'googleapis', 'com'], 'youtube/v3/search', {
part: 'snippet',
q: query,
type: 'video',
videoEmbeddable: 'true',
maxResults: 10,
key: ytApiKey
});
const data = await getJsonXHR(apiUrl);
if (data && Array.isArray(data.items)) {
for (let i = 0; i < data.items.length; i++) {
const id = data.items[i] && data.items[i].id && data.items[i].id.videoId;
if (isValidYtId(id) && foundIds.indexOf(id) === -1) foundIds.push(id);
}
}
if (foundIds.length) return foundIds;
} catch (e) {}
}
const pipedHosts = [
['pipedapi', 'kavin', 'rocks'],
['pipedapi', 'adminforge', 'de'],
['api', 'piped', 'private', 'coffee'],
['pipedapi', 'smnz', 'de']
];
for (let h = 0; h < pipedHosts.length; h++) {
try {
const url = buildApiUrl(pipedHosts[h], 'search', {
q: query,
filter: 'videos'
});
const res = await getJsonXHR(url);
const items = (res && Array.isArray(res.items)) ? res.items : [];
for (let i = 0; i < items.length; i++) {
const itemUrl = items[i] && items[i].url ? items[i].url : '';
const id = extractYouTubeId(itemUrl);
if (isValidYtId(id) && foundIds.indexOf(id) === -1) {
foundIds.push(id);
if (foundIds.length >= 10) break;
}
}
if (foundIds.length) return foundIds;
} catch (e) {}
}
const invHosts = [
['inv', 'nadeko', 'net'],
['invidious', 'nerdvpn', 'de'],
['yewtu', 'be']
];
for (let h = 0; h < invHosts.length; h++) {
try {
const url = buildApiUrl(invHosts[h], 'api/v1/search', {
q: query,
type: 'video'
});
const items = await getJsonXHR(url);
if (Array.isArray(items)) {
for (let i = 0; i < items.length; i++) {
const id = items[i] && items[i].videoId;
if (isValidYtId(id) && foundIds.indexOf(id) === -1) {
foundIds.push(id);
if (foundIds.length >= 10) break;
}
}
}
if (foundIds.length) return foundIds;
} catch (e) {}
}
return foundIds;
}
function stopAllMedia() {
userPausedMedia = true;
try {
audioPlayer.pause();
audioPlayer.removeAttribute('src');
audioPlayer.load();
} catch (e) {}
if (ytPlayer && typeof ytPlayer.stopVideo === 'function') {
try { ytPlayer.stopVideo(); } catch (e) {}
}
ytPlaylistIds = [];
ytPlaylistIdx = 0;
ytBox.classList.remove('show');
btnMediaNext.style.display = 'none';
activeMediaType = '';
isMusicPlaying = false;
mediaBar.classList.remove('show');
if (autoStandby && !isSpeaking && typeof startStandbyMic === 'function') startStandbyMic();
}
function pauseAllMedia() {
userPausedMedia = true;
if (activeMediaType === 'audio') {
audioPlayer.pause();
} else if (activeMediaType === 'youtube' && ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
try { ytPlayer.pauseVideo(); } catch (e) {}
}
isMusicPlaying = false;
btnMediaPause.textContent = 'Lire';
if (autoStandby && !isSpeaking && typeof startStandbyMic === 'function') startStandbyMic();
}
function resumeAllMedia() {
userPausedMedia = false;
if (activeMediaType === 'audio') {
audioPlayer.play().catch(() => {});
} else if (activeMediaType === 'youtube' && ytPlayer && typeof ytPlayer.playVideo === 'function') {
try { ytPlayer.playVideo(); } catch (e) {}
}
isMusicPlaying = true;
btnMediaPause.textContent = 'Pause';
}
btnMediaPause.addEventListener('click', () => {
if (isMusicPlaying) {
pauseAllMedia();
statusEl.textContent = 'Musique en pause';
} else {
resumeAllMedia();
statusEl.textContent = 'Lecture en cours';
}
});
btnMediaNext.addEventListener('click', () => {
if (activeMediaType === 'youtube') {
playNextYtInQueue();
}
});
btnMediaStop.addEventListener('click', () => {
stopAllMedia();
statusEl.textContent = 'Lecture arretee';
});
audioPlayer.addEventListener('ended', () => {
isMusicPlaying = false;
btnMediaPause.textContent = 'Lire';
});
function playYouTubeQueue(videoIds, labelText) {
stopAllMedia();
userPausedMedia = false;
ytPlaylistIds = videoIds.slice();
ytPlaylistIdx = 0;
activeMediaType = 'youtube';
mediaBar.classList.add('show');
ytBox.classList.add('show');
btnMediaNext.style.display = ytPlaylistIds.length > 1 ? '' : 'none';
mediaLabel.textContent = labelText || 'YouTube';
btnMediaPause.textContent = 'Pause';
isMusicPlaying = true;
const runLoad = () => {
userPausedMedia = false;
ytPlayer.loadVideoById(ytPlaylistIds[0]);
setMediaVolumePercent(isDucked || isSpeaking ? 10 : 100);
if (autoStandby && !isSpeaking && typeof startStandbyMic === 'function') startStandbyMic();
};
if (ytPlayer && typeof ytPlayer.loadVideoById === 'function') {
runLoad();
} else {
pendingYtAction = runLoad;
loadYouTubeApi();
}
}
async function searchAndPlayAudius(query) {
const hosts = [
['discoveryprovider', 'audius', 'co'],
['discoveryprovider2', 'audius', 'co'],
['discoveryprovider3', 'audius', 'co']
];
for (let i = 0; i < hosts.length; i++) {
try {
const searchUrl = buildApiUrl(hosts[i], 'v1/tracks/search', {
query: query,
app_name: 'CapsuleHolographiqueMiku'
});
const res = await getJsonXHR(searchUrl);
const tracks = (res && Array.isArray(res.data)) ? res.data : [];
for (let j = 0; j < tracks.length; j++) {
const tr = tracks[j];
if (tr && tr.id && tr.is_streamable !== false) {
const streamUrl = buildApiUrl(hosts[i], 'v1/tracks/' + tr.id + '/stream', {
app_name: 'CapsuleHolographiqueMiku'
});
const artist = (tr.user && tr.user.name) ? tr.user.name : '';
const label = artist ? (tr.title + ' - ' + artist) : tr.title;
stopAllMedia();
userPausedMedia = false;
audioPlayer.src = streamUrl;
audioPlayer.volume = (isDucked || isSpeaking) ? 0.10 : 1.0;
await audioPlayer.play();
activeMediaType = 'audio';
mediaBar.classList.add('show');
btnMediaNext.style.display = 'none';
mediaLabel.textContent = label;
btnMediaPause.textContent = 'Pause';
isMusicPlaying = true;
return label;
}
}
} catch (e) {}
}
return null;
}
async function searchAndPlayRadio(stationQuery) {
const radioHosts = [
['de1', 'api', 'radio-browser', 'info'],
['nl1', 'api', 'radio-browser', 'info'],
['at1', 'api', 'radio-browser', 'info']
];
for (let i = 0; i < radioHosts.length; i++) {
try {
const url = buildApiUrl(radioHosts[i], 'json/stations/search', {
name: stationQuery,
limit: 5,
order: 'votes',
reverse: 'true',
hidebroken: 'true'
});
const list = await getJsonXHR(url);
if (Array.isArray(list)) {
for (let j = 0; j < list.length; j++) {
const st = list[j];
const stream = st.url_resolved || st.url;
if (stream && stream.startsWith('https://')) {
stopAllMedia();
userPausedMedia = false;
audioPlayer.src = stream;
audioPlayer.volume = (isDucked || isSpeaking) ? 0.10 : 1.0;
await audioPlayer.play();
activeMediaType = 'audio';
mediaBar.classList.add('show');
btnMediaNext.style.display = 'none';
mediaLabel.textContent = 'Radio : ' + st.name;
btnMediaPause.textContent = 'Pause';
isMusicPlaying = true;
return st.name;
}
}
}
} catch (e) {}
}
return null;
}
async function handleMusicCommand(rawQuery) {
const trimmed = rawQuery.trim();
const plain = normalizePlain(trimmed);
const directId = extractYouTubeId(trimmed);
if (directId) {
triggerAnimation('happyJump', 2.4);
playYouTubeQueue([directId], 'Video YouTube');
speakFrench("Je lance votre video YouTube dans la page.");
return;
}
if (plain.includes('radio')) {
const stationName = removeStopWords(trimmed, [
'miku', 'mets', 'lance', 'ecoute', 'ecouter', 'joue', 'la', 'radio', 'fm', 'webradio'
]) || 'FIP';
triggerAnimation('think', 2.2);
statusEl.textContent = 'Recherche radio : ' + stationName + '...';
const playedRadio = await searchAndPlayRadio(stationName);
if (playedRadio) {
triggerAnimation('happyJump', 2.4);
speakFrench("Je mets la radio " + playedRadio + ".");
return;
}
}
const forceYoutube = plain.includes('youtube');
const songQuery = removeStopWords(trimmed, [
'miku', 'joue', 'mets', 'lance', 'ecoute', 'ecouter', 'lire', 'lis', 'ouvre',
'sur', 'youtube', 'la', 'musique', 'une', 'chanson', 'de', 'du'
]) || 'Hatsune Miku';
triggerAnimation('think', 2.2);
statusEl.textContent = 'Recherche : ' + songQuery + '...';
if (!forceYoutube) {
const playedLabel = await searchAndPlayAudius(songQuery);
if (playedLabel) {
triggerAnimation('happyJump', 2.5);
speakFrench("Je lance " + playedLabel + ".");
return;
}
}
const ytIds = await searchYouTubeEmbeddableIds(songQuery);
if (ytIds.length > 0) {
triggerAnimation('happyJump', 2.5);
playYouTubeQueue(ytIds, 'YouTube : ' + songQuery);
speakFrench("Je lance " + songQuery + " sur YouTube.");
return;
}
const fallbackAudius = await searchAndPlayAudius(songQuery);
if (fallbackAudius) {
triggerAnimation('happyJump', 2.5);
speakFrench("Je lance " + fallbackAudius + ".");
return;
}
triggerAnimation('surprised', 2.0);
speakFrench("Desolee, je n'ai trouve aucune video lisible pour " + songQuery + ".");
}
// =========================================================
// 4. METEO ACTUELLE & PREVISIONS DEMAIN / APRES-DEMAIN
// =========================================================
function extractCityName(rawQuery) {
const stopWords = [
'miku', 'meteo', 'prevision', 'previsions', 'quel', 'quelle', 'quels', 'quelles',
'temps', 'fait', 'fera', 'il', 't', 'sera', 'a', 'au', 'aux',
'sur', 'de', 'du', 'des', 'la', 'le', 'les', 'en', 'pour', 'dans',
'vers', 'chez', 'ville', 'aujourd', 'hui', 'demain', 'apres',
'donne', 'moi', 'dis', 'est', 'temperature', 'actuelle', 'maintenant'
];
return removeStopWords(rawQuery, stopWords) || 'paris';
}
function weatherCodeToText(code) {
if (code === 0) return 'un ciel degage';
if (code === 1 || code === 2) return 'un ciel partiellement nuageux';
if (code === 3) return 'un temps couvert';
if (code === 45 || code === 48) return 'du brouillard';
if (code >= 51 && code <= 67) return 'de la pluie';
if (code >= 71 && code <= 77) return 'de la neige';
if (code >= 80 && code <= 82) return 'des averses';
return "de l'orage";
}
async function findCoords(city) {
const presets = {
'paris': { name: 'Paris', lat: 48.8566, lon: 2.3522 },
'lyon': { name: 'Lyon', lat: 45.7640, lon: 4.8357 },
'marseille': { name: 'Marseille', lat: 43.2965, lon: 5.3698 },
'toulouse': { name: 'Toulouse', lat: 43.6047, lon: 1.4442 },
'nice': { name: 'Nice', lat: 43.7102, lon: 7.2620 },
'nantes': { name: 'Nantes', lat: 47.2184, lon: -1.5536 },
'strasbourg': { name: 'Strasbourg', lat: 48.5734, lon: 7.7521 },
'montpellier': { name: 'Montpellier', lat: 43.6108, lon: 3.8767 },
'bordeaux': { name: 'Bordeaux', lat: 44.8378, lon: -0.5792 },
'lille': { name: 'Lille', lat: 50.6292, lon: 3.0573 },
'rennes': { name: 'Rennes', lat: 48.1173, lon: -1.6778 },
'annecy': { name: 'Annecy', lat: 45.8992, lon: 6.1294 },
'grenoble': { name: 'Grenoble', lat: 45.1885, lon: 5.7245 },
'tokyo': { name: 'Tokyo', lat: 35.6762, lon: 139.6503 }
};
if (presets[city]) return presets[city];
try {
const u1 = buildApiUrl(['api-adresse', 'data', 'gouv', 'fr'], 'search/', {
q: city,
type: 'municipality',
limit: 1
});
const d1 = await getJsonXHR(u1);
if (d1 && d1.features && d1.features.length) {
const f = d1.features[0];
return {
name: f.properties.city || f.properties.name,
lat: f.geometry.coordinates[1],
lon: f.geometry.coordinates[0]
};
}
} catch (e) {}
try {
const u2 = buildApiUrl(['geocoding-api', 'open-meteo', 'com'], 'v1/search', {
name: city,
count: 1,
language: 'fr',
format: 'json'
});
const d2 = await getJsonXHR(u2);
if (d2 && d2.results && d2.results.length) {
return {
name: d2.results[0].name,
lat: d2.results[0].latitude,
lon: d2.results[0].longitude
};
}
} catch (e) {}
try {
const u3 = buildApiUrl(['photon', 'komoot', 'io'], 'api/', {
q: city,
limit: 1
});
const d3 = await getJsonXHR(u3);
if (d3 && d3.features && d3.features.length) {
const f = d3.features[0];
return {
name: f.properties.name || city,
lat: f.geometry.coordinates[1],
lon: f.geometry.coordinates[0]
};
}
} catch (e) {}
return null;
}
async function handleWeather(rawQuery) {
triggerAnimation('think', 2.2);
const plain = normalizePlain(rawQuery);
const isAfterTomorrow = plain.includes('apres demain') || plain.includes('apres-demain');
const isTomorrow = !isAfterTomorrow && plain.includes('demain');
const dayOffset = isAfterTomorrow ? 2 : (isTomorrow ? 1 : 0);
const city = extractCityName(rawQuery);
statusEl.textContent = 'Recherche meteo' + (dayOffset === 1 ? ' de demain' : (dayOffset === 2 ? " d'apres-demain" : '')) + ' pour ' + city + '...';
const place = await findCoords(city);
if (!place) {
triggerAnimation('surprised', 2.0);
speakFrench("Je n'ai pas trouve la ville " + city + ".");
return;
}
const lat = Number(place.lat).toFixed(4);
const lon = Number(place.lon).toFixed(4);
try {
if (dayOffset > 0) {
const fUrl = buildApiUrl(['api', 'open-meteo', 'com'], 'v1/forecast', {
latitude: lat,
longitude: lon,
daily: 'weather_code,temperature_2m_max,temperature_2m_min',
timezone: 'auto',
forecast_days: 3
});
const fData = await getJsonXHR(fUrl);
if (fData && fData.daily && Array.isArray(fData.daily.temperature_2m_max) && fData.daily.temperature_2m_max.length > dayOffset) {
const tMin = Math.round(fData.daily.temperature_2m_min[dayOffset]);
const tMax = Math.round(fData.daily.temperature_2m_max[dayOffset]);
const ciel = weatherCodeToText(fData.daily.weather_code[dayOffset]);
const labelJour = dayOffset === 1 ? 'Demain' : 'Apres-demain';
triggerAnimation('nod', 2.2);
speakFrench(labelJour + ' a ' + place.name + ', il est prevu ' + ciel + ' avec des temperatures allant de ' + tMin + ' a ' + tMax + ' degres.');
return;
}
} else {
const wUrl = buildApiUrl(['api', 'open-meteo', 'com'], 'v1/forecast', {
latitude: lat,
longitude: lon,
current: 'temperature_2m,weather_code'
});
const wData = await getJsonXHR(wUrl);
if (wData && wData.current && typeof wData.current.temperature_2m === 'number') {
const temp = Math.round(wData.current.temperature_2m);
const ciel = weatherCodeToText(wData.current.weather_code);
triggerAnimation('nod', 2.2);
speakFrench('A ' + place.name + ', il fait actuellement ' + temp + ' degres avec ' + ciel + '.');
return;
}
}
} catch (err) {
const msg = err && err.message ? err.message : 'erreur';
speakFrench('Erreur meteo : ' + msg);
}
}
// =========================================================
// 5. BASE DE CONNAISSANCES WIKIPEDIA (FR) - JSONP SANS CORS
// =========================================================
function extractWikiTopic(rawQuery) {
const stopWords = [
'miku', 'qu', 'est', 'ce', 'que', 'qui', 'etait', 'definition',
'explique', 'moi', 'parle', 'de', 'du', 'des', 'le', 'la', 'les',
'l', 'un', 'une', 'd', 'wikipedia', 'recherche', 'cherche',
'infos', 'information', 'informations', 'sur', 'sais', 'tu', 'connais'
];
return removeStopWords(rawQuery, stopWords);
}
function cleanWikiExtract(rawExtract) {
if (!rawExtract) return '';
let noParens = '';
let depth = 0;
for (let i = 0; i < rawExtract.length; i++) {
const ch = rawExtract.charAt(i);
if (ch === '(') { depth++; continue; }
if (ch === ')') { if (depth > 0) depth--; continue; }
if (depth === 0) noParens += ch;
}
const txt = noParens.split('  ').join(' ').trim();
const sentences = splitSentencesSimple(txt);
let summary = sentences.slice(0, 2).join(' ').trim();
if (summary.length > 340) {
summary = summary.slice(0, 337) + '...';
}
return summary;
}
function wikiJsonp(paramsObj) {
return new Promise((resolve, reject) => {
const cbName = 'wikiCb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
const script = document.createElement('script');
const timer = setTimeout(() => {
cleanup();
reject(new Error('Delai Wikipedia depasse'));
}, 8000);
function cleanup() {
clearTimeout(timer);
try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
if (script.parentNode) script.parentNode.removeChild(script);
}
window[cbName] = function(data) {
cleanup();
resolve(data);
};
const fullParams = Object.assign({ format: 'json', callback: cbName }, paramsObj);
script.src = buildApiUrl(['fr', 'wikipedia', 'org'], 'w/api.php', fullParams);
script.onerror = function() {
cleanup();
reject(new Error('Connexion Wikipedia impossible'));
};
document.head.appendChild(script);
});
}
async function handleWikipedia(rawQuery) {
triggerAnimation('think', 2.4);
const topic = extractWikiTopic(rawQuery);
if (!topic) {
speakFrench("Sur quel sujet souhaitez-vous que je fasse une recherche ?");
return;
}
statusEl.textContent = 'Recherche Wikipedia : ' + topic + '...';
try {
const searchData = await wikiJsonp({
action: 'query',
list: 'search',
srsearch: topic,
srlimit: 1
});
const hits = (searchData && searchData.query && Array.isArray(searchData.query.search))
? searchData.query.search
: [];
if (!hits.length) {
triggerAnimation('surprised', 2.0);
speakFrench("Je n'ai trouve aucun article sur Wikipedia concernant " + topic + ".");
return;
}
const bestTitle = hits[0].title;
const extractData = await wikiJsonp({
action: 'query',
prop: 'extracts',
exintro: 1,
explaintext: 1,
redirects: 1,
titles: bestTitle
});
const pages = (extractData && extractData.query && extractData.query.pages)
? extractData.query.pages
: {};
let rawText = '';
for (const pageId in pages) {
if (Object.prototype.hasOwnProperty.call(pages, pageId) && pages[pageId].extract) {
rawText = pages[pageId].extract;
break;
}
}
const summary = cleanWikiExtract(rawText);
if (!summary || summary.toLowerCase().includes('peut faire reference a')) {
speakFrench("J'ai trouve plusieurs sujets pour " + bestTitle + ". Pouvez-vous preciser votre demande ?");
return;
}
triggerAnimation('nod', 2.4);
speakFrench(summary);
} catch (err) {
const msg = err && err.message ? err.message : 'erreur';
speakFrench('Erreur Wikipedia : ' + msg);
}
}
