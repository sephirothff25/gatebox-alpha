// =========================================================
// 6. MOT-CLE "MIKU" & DIALOGUE LOCAL (SANS EVAL)
// =========================================================
const chatReplies = [
  "Je vous ecoute attentivement ! Demandez-moi l'heure, la date, la meteo, Wikipedia, la radio ou une musique.",
  "C'est toujours un plaisir de discuter avec vous dans ma capsule holographique !",
  "Je suis la pour vous tenir compagnie. Que souhaitez-vous savoir ou ecouter ?"
];

function extractAfterWakeWord(rawText) {
  const wakeVariants = [
    'miku', 'mikou', 'micou', 'miko', 'mickou', 'myku', 'miquou',
    'mickey', 'mickeys', 'nikou', 'nicou', 'mi-cou', 'mi-kou', 'mie'
  ];
  const plainFull = normalizePlain(rawText)
    .split('mi cou').join('miku')
    .split('mi kou').join('miku')
    .split('mie coup').join('miku')
    .split('mie cou').join('miku');
  const words = plainFull.split(' ');
  let found = false;
  const keptWords = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i].trim();
    if (!w) continue;
    if (wakeVariants.indexOf(w) !== -1) {
      found = true;
    } else {
      keptWords.push(w);
    }
  }
  if (!found && Date.now() > awakeUntil) return null;
  return {
    wakeDetected: found,
    command: keptWords.join(' ').trim()
  };
}

function tryCalculate(low) {
  let cleaned = low
    .split('combien font').join('')
    .split('calcule').join('')
    .split('fois').join('*')
    .split('x').join('*')
    .split('plus').join('+')
    .split('moins').join('-')
    .split(',').join('.');
  let expr = '';
  const allowed = '0123456789+*/.-';
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned.charAt(i);
    if (allowed.indexOf(ch) !== -1) expr += ch;
  }
  if (!expr) return null;
  let opIdx = -1;
  let opChar = '';
  for (let i = 1; i < expr.length; i++) {
    const c = expr.charAt(i);
    if (c === '+' || c === '-' || c === '*' || c === '/') {
      opIdx = i;
      opChar = c;
      break;
    }
  }
  if (opIdx === -1) return null;
  const a = parseFloat(expr.slice(0, opIdx));
  const b = parseFloat(expr.slice(opIdx + 1));
  if (!isFinite(a) || !isFinite(b)) return null;
  let res = NaN;
  if (opChar === '+') res = a + b;
  else if (opChar === '-') res = a - b;
  else if (opChar === '*') res = a * b;
  else if (opChar === '/' && b !== 0) res = a / b;
  if (typeof res === 'number' && isFinite(res)) {
    return 'Cela fait ' + String(Math.round(res * 100) / 100).split('.').join(' virgule ') + '.';
  }
  return null;
}

function isWikiQuery(plain) {
  const triggers = [
    'c est quoi', 'qu est ce que', 'qu est ce qu', 'qui est', 'qui etait',
    'definition', 'explique', 'parle moi de', 'parle de', 'wikipedia',
    'recherche', 'cherche', 'infos sur', 'information sur', 'informations sur',
    'que sais tu sur', 'connais tu'
  ];
  for (let i = 0; i < triggers.length; i++) {
    if (plain.includes(triggers[i])) return true;
  }
  return false;
}

function processQuestion(rawText, fromVoice = false) {
  let q = rawText.trim();
  if (fromVoice) {
    const extracted = extractAfterWakeWord(q);
    if (extracted === null) {
      awakeUntil = 0;
      if (!isSpeaking) restoreMediaVolume();
      statusEl.textContent = 'En veille (dites Miku)...';
      return;
    }
    duckMediaVolume(10000);
    if (extracted.command === '') {
      awakeUntil = Date.now() + 10000;
      triggerAnimation('wave', 2.4);
      speakFrench("Oui, je vous ecoute !", true);
      return;
    }
    q = extracted.command;
  }
  awakeUntil = 0;
  const low = q.toLowerCase();
  const plain = normalizePlain(q);

  if (plain.includes('mode nuit') || plain.includes('va dormir')) {
    nightPreference = 'on';
    localStorage.setItem('miku_night_mode', 'on');
    applyNightState(true, true);
    triggerAnimation('bow', 2.2);
    speakFrench("Bonne nuit, je passe en mode eclairage doux.");
    return;
  }
  if (plain.includes('mode jour') || plain.includes('reveille')) {
    nightPreference = 'off';
    localStorage.setItem('miku_night_mode', 'off');
    applyNightState(false, true);
    triggerAnimation('happyJump', 2.3);
    speakFrench("Me revoila en mode jour !");
    return;
  }

  if (plain === 'stop' || plain === 'arrete' || plain.includes('arrete la musique') || plain.includes('stop la musique') || plain.includes('coupe la musique') || plain.includes('coupe youtube')) {
    stopAllMedia();
    triggerAnimation('nod', 1.8);
    speakFrench("J'ai arrete la lecture.");
    return;
  }
  if (plain === 'pause' || plain.includes('mets en pause') || plain.includes('met en pause')) {
    pauseAllMedia();
    restoreMediaVolume();
    statusEl.textContent = 'Musique en pause';
    return;
  }
  if (plain === 'reprends' || plain === 'lecture' || plain === 'play' || plain.includes('reprends la musique')) {
    resumeAllMedia();
    restoreMediaVolume();
    statusEl.textContent = 'Reprise de la lecture';
    return;
  }
  if (plain === 'suivant' || plain === 'morceau suivant' || plain === 'video suivante') {
    if (activeMediaType === 'youtube') {
      playNextYtInQueue();
    }
    restoreMediaVolume();
    return;
  }
  if (extractYouTubeId(q) || plain.startsWith('joue ') || plain.startsWith('mets ') || plain.startsWith('lance ') || plain.startsWith('ecoute ') || plain.includes('youtube') || plain.includes('chanson') || plain.includes('musique') || plain.includes('radio')) {
    handleMusicCommand(q);
    return;
  }
  if (low.includes('meteo') || low.includes('m\u00e9t\u00e9o') || low.includes('quel temps')) {
    handleWeather(q);
    return;
  }
  if (low.startsWith('bonjour') || low.startsWith('salut') || low.startsWith('coucou') || low.startsWith('bonsoir') || low.includes('au revoir')) {
    triggerAnimation('wave', 2.8);
    speakFrench("Bonjour ! Je suis ravie de vous retrouver dans ma capsule holographique.");
    return;
  }
  if (low.includes('tu es belle') || low.includes("t'es belle") || low.includes('mignonne') || low.includes('geniale') || low.includes('super') || low.includes('adore') || low.includes('aime')) {
    triggerAnimation('winkCheer', 2.4);
    speakFrench("Oh, merci beaucoup ! Vous me rendez vraiment heureuse.");
    return;
  }
  if (low.includes('merci') || low === 'oui' || low.includes("d'accord")) {
    triggerAnimation('bow', 2.2);
    speakFrench("Avec grand plaisir !");
    return;
  }
  if (low.includes('bonne nuit') || low.includes('dors bien')) {
    triggerAnimation('wave', 2.6);
    speakFrench("Bonne nuit, faites de beaux reves ! Je veille sur vous.");
    return;
  }
  if (low.includes('comment vas-tu') || low.includes('tu vas bien') || low.includes('ca va') || low.includes('\u00e7a va')) {
    triggerAnimation('happyJump', 2.3);
    speakFrench("Je me sens en pleine forme dans mon hologramme ! Et vous, comment se passe votre journee ?");
    return;
  }
  if (low.includes('qui es-tu') || low.includes('qui es tu') || low.includes('ton nom') || low.includes('presente-toi')) {
    triggerAnimation('handsOnHips', 2.6);
    speakFrench("Je suis Hatsune Miku, votre assistante holographique personnelle dans votre capsule holographique.");
    return;
  }
  if (low.includes('quelle heure') || low === 'heure') {
    triggerAnimation('nod', 1.8);
    const now = new Date();
    speakFrench('Il est actuellement ' + now.getHours() + ' heures ' + String(now.getMinutes()).padStart(2, '0') + '.');
    return;
  }
  if (low.includes('quel jour') || low.includes('quelle date') || low === 'date') {
    triggerAnimation('nod', 1.8);
    const dateStr = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    speakFrench('Nous sommes le ' + dateStr + '.');
    return;
  }
  const calcReply = tryCalculate(low);
  if (calcReply) {
    triggerAnimation('think', 2.2);
    speakFrench(calcReply);
    return;
  }
  if (isWikiQuery(plain)) {
    handleWikipedia(q);
    return;
  }
  triggerAnimation('handsOnHips', 2.4);
  const reply = chatReplies[Math.floor(Math.random() * chatReplies.length)];
  speakFrench(reply);
}

loadYouTubeApi();

document.getElementById('btnTest').addEventListener('click', () => {
  autoStandby = true;
  btnAuto.classList.add('active');
  triggerAnimation('wave', 2.8);
  speakFrench("Bonjour ! Je suis Hatsune Miku. Dites simplement Miku suivi de votre demande.");
});

document.getElementById('btnSay').addEventListener('click', () => {
  const txt = sayInput.value.trim();
  if (!txt) return;
  sayInput.value = '';
  processQuestion(txt, false);
});

sayInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const txt = sayInput.value.trim();
    if (!txt) return;
    sayInput.value = '';
    processQuestion(txt, false);
  }
});

// =========================================================
// 7. ECOUTE RAPIDE DU MOT-CLE "MIKU" (3 HYPOTHESES + DIRECT)
// =========================================================
function startStandbyMic() {
  if (isListening || isSpeaking || !autoStandby) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    statusEl.textContent = 'Micro non supporte sur ce navigateur';
    return;
  }
  stopSpeechRecognition();
  recognition = new SR();
  recognition.lang = 'fr-FR';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3;
  recognition.onstart = () => {
    isListening = true;
    statusEl.textContent = Date.now() < awakeUntil
      ? 'Miku vous ecoute (son a 10%)...'
      : 'En veille (dites Miku)...';
  };
  recognition.onresult = (e) => {
    const last = e.results.length - 1;
    const resultList = e.results[last];
    if (!resultList) return;
    let bestTranscript = resultList[0] ? resultList[0].transcript : '';
    for (let a = 0; a < resultList.length; a++) {
      const cand = resultList[a].transcript || '';
      const normCand = normalizePlain(cand);
      if (
        normCand.includes('miku') || normCand.includes('mikou') ||
normCand.includes('micou') || normCand.includes('miko') ||
normCand.includes('mickey') || normCand.includes('mi cou')
) {
bestTranscript = cand;
duckMediaVolume(10000);
break;
}
}
if (!bestTranscript) return;
lastTranscriptCaptured = bestTranscript;
statusEl.textContent = 'Micro : ' + bestTranscript;
if (interimCommitTimer) clearTimeout(interimCommitTimer);
if (resultList.isFinal) {
lastTranscriptCaptured = '';
processQuestion(bestTranscript, true);
} else {
interimCommitTimer = setTimeout(() => {
if (lastTranscriptCaptured && !isSpeaking) {
const toRun = lastTranscriptCaptured;
lastTranscriptCaptured = '';
try { recognition.stop(); } catch (err) {}
processQuestion(toRun, true);
}
}, 1100);
}
};
recognition.onerror = (ev) => {
isListening = false;
const code = ev ? ev.error : '';
if (code === 'not-allowed') {
autoStandby = false;
btnAuto.classList.remove('active');
statusEl.textContent = "Autorisez le micro puis activez Veille Miku";
}
};
recognition.onend = () => {
isListening = false;
if (autoStandby && !isSpeaking) {
restartTimer = setTimeout(startStandbyMic, 250);
}
};
try {
recognition.start();
} catch (e) {
isListening = false;
}
}
document.getElementById('btnMic').addEventListener('click', () => {
awakeUntil = Date.now() + 10000;
duckMediaVolume(10000);
if (!isListening) {
autoStandby = true;
btnAuto.classList.add('active');
startStandbyMic();
} else {
statusEl.textContent = 'Miku vous ecoute (son a 10%)...';
}
});
btnAuto.addEventListener('click', () => {
autoStandby = !autoStandby;
btnAuto.classList.toggle('active', autoStandby);
if (autoStandby) {
startStandbyMic();
} else {
stopSpeechRecognition();
restoreMediaVolume();
statusEl.textContent = 'Micro coupe';
}
});
