async function askMiku(rawText) {
  const text = rawText.trim();
  if (!text) return;
  const low = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const directYtId = extractYouTubeId(text);
  if (directYtId) {
    speak('Je lance cette video YouTube !', 'happy');
    playYouTubeVideoId(directYtId);
    return;
  }

  if (/\b(stop|arrete|coupe|tais|silence)\b/.test(low)) {
    if (M.isMediaPlaying) {
      stopMedia(false);
    } else {
      window.speechSynthesis && window.speechSynthesis.cancel();
      M.isTalking = false;
      setStatus('En pause.');
    }
    return;
  }

  if (/\b(suivant|suivante|autre musique|passe)\b/.test(low) && M.isMediaPlaying) {
    speak('Morceau suivant !', 'happy');
    playNextTrack();
    return;
  }

  if (/\b(mode nuit|va dormir|bonne nuit|dors)\b/.test(low)) {
    M.nightPreference = 'on';
    localStorage.setItem('miku_night_mode', 'on');
    applyNightState(true, true);
    speak('Bonne nuit. Je passe en mode veille douce.', 'relaxed');
    return;
  }

  if (/\b(mode jour|reveille|bonjour miku)\b/.test(low) && M.isNightMode) {
    M.nightPreference = 'off';
    localStorage.setItem('miku_night_mode', 'off');
    applyNightState(false, true);
    speak('Bonjour ! Me revoila en pleine forme !', 'happy');
    return;
  }

  if (/\b(youtube|yt)\b/.test(low)) {
    const q = text.replace(/.*?\b(?:youtube|yt)\b\s*(?:de|du|des|le|la|les|sur)?\s*/i, '').trim() || 'Hatsune Miku';
    speak('Je lance ' + q + ' sur YouTube !', 'happy');
    playYouTubeQuery(q);
    return;
  }

  if (/\b(musique|chanson|joue|mets|lance|ecouter|radio)\b/.test(low)) {
    let q = text
      .replace(/.*?\b(?:musique|chanson|joue|mets|lance|ecouter|radio)\b\s*(?:de|du|des|le|la|les|un|une)?\s*/i, '')
      .trim();
    if (!q || /^(de la|la|une)?\s*musique$/i.test(q)) q = 'Hatsune Miku';
    speak('Je cherche ' + q + ' !', 'happy');
    const ok = await playAudiusOrRadio(q);
    if (!ok) {
      speak('Je lance ' + q + ' sur YouTube !', 'happy');
      playYouTubeQuery(q);
    }
    return;
  }

  if (/\b(meteo|temps fait|quel temps|temperature|pluie|soleil)\b/.test(low)) {
    const m = low.match(/\b(?:a|sur|pour|dans)\s+([a-z\s-]{2,25})/);
    const city = m ? m[1].trim() : 'Paris';
    await getWeather(city);
    return;
  }

  if (/\b(heure|quelle heure)\b/.test(low)) {
    const now = new Date();
    speak('Il est ' + now.getHours() + ' heures ' + String(now.getMinutes()).padStart(2, '0') + '.', 'happy');
    return;
  }

  if (/\b(date|quel jour)\b/.test(low)) {
    const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    speak('Nous sommes le ' + d + '.', 'happy');
    return;
  }

  if (/\b(bonjour|salut|coucou|hello|hey|yo)\b/.test(low)) {
    const greets = [
      'Coucou ! Je suis ravie de te voir dans ma Gatebox !',
      'Salut ! Comment se passe ta journee ?',
      'Bonjour ! Que puis-je faire pour toi aujourd hui ?'
    ];
    speak(greets[Math.floor(Math.random() * greets.length)], 'happy');
    return;
  }

  if (/\b(ca va|comment vas|comment tu vas)\b/.test(low)) {
    speak('Je vais super bien, merci ! Et toi, tu es en forme ?', 'happy');
    return;
  }

  if (/\b(qui es tu|ton nom|tu es qui|presente toi)\b/.test(low)) {
    speak('Je suis Hatsune Miku, ton assistante holographique personnelle !', 'happy');
    return;
  }

  if (/\b(blague|raconte|fais moi rire)\b/.test(low)) {
    const jokes = [
      'Pourquoi les plongeurs plongent-ils toujours en arriere ? Parce que sinon ils tombent dans le bateau !',
      'Que dit une imprimante dans l eau ? J ai papier !',
      'Quel est le comble pour un electricien ? De ne pas etre au courant !'
    ];
    speak(jokes[Math.floor(Math.random() * jokes.length)], 'happy');
    return;
  }

  if (/\b(merci|genial|super|bravo|parfait)\b/.test(low)) {
    speak('Avec grand plaisir !', 'happy');
    return;
  }

  const cleanQ = text
    .replace(/^(c est quoi|qu est ce que|qui est|parle moi de|explique|dis moi|cherche)\s+/i, '')
    .replace(/[?!.]+$/, '')
    .trim();
  if (cleanQ.length >= 2) {
    const wikiAns = await askWiki(cleanQ);
    if (wikiAns) {
      speak(wikiAns, 'neutral');
      return;
    }
  }

  speak('Je t ai entendu dire : ' + text + '. Tu veux que je cherche une musique ou une info la-dessus ?', 'surprised');
}

const sayInput = document.getElementById('sayInput');
document.getElementById('btnSay').addEventListener('click', () => {
  const v = sayInput.value.trim();
  if (!v) return;
  sayInput.value = '';
  askMiku(v);
});
sayInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btnSay').click();
});

document.getElementById('btnTest').addEventListener('click', () => {
  speak('Coucou ! Ma voix et mes animations fonctionnent parfaitement !', 'happy');
});

const btnAuto = document.getElementById('btnAuto');
btnAuto.addEventListener('click', () => {
  M.autoWake = !M.autoWake;
  btnAuto.classList.toggle('active', M.autoWake);
  btnAuto.textContent = M.autoWake ? 'Veille Miku' : 'Ecoute Directe';
  speak(M.autoWake ? 'Dis Miku pour m appeler.' : 'Ecoute directe activee.', 'neutral');
});

const btnMic = document.getElementById('btnMic');
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let wantMic = false;

function armWakeWindow() {
  M.isAwake = true;
  clearTimeout(M.awakeTimer);
  M.awakeTimer = setTimeout(() => {
    M.isAwake = false;
    if (wantMic) setStatus('En veille (dites "Miku"...)');
  }, 15000);
}

if (SpeechRec) {
  recognition = new SpeechRec();
  recognition.lang = 'fr-FR';
  recognition.continuous = true;
  recognition.interimResults = false;

  recognition.onstart = () => {
    M.isListening = true;
    btnMic.classList.add('active');
    btnMic.textContent = 'Micro ON';
    setStatus(M.autoWake ? 'En veille (dites "Miku"...)' : 'Ecoute en cours...');
  };

  recognition.onresult = (event) => {
    const res = event.results[event.results.length - 1];
    if (!res || !res.isFinal) return;
    const transcript = res[0].transcript.trim();
    if (!transcript) return;

    const low = transcript.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const hasWake = /\b(miku|mikou|mico|mikku)\b/.test(low);

    if (!M.autoWake || M.isAwake || hasWake) {
      const cleaned = transcript.replace(/\b(miku|mikou|mico|mikku)[,:\s]*/gi, '').trim();
      armWakeWindow();
      if (!cleaned && hasWake) {
        speak('Oui, je t ecoute ?', 'happy');
      } else if (cleaned) {
        askMiku(cleaned);
      }
    }
  };

  recognition.onerror = (e) => {
    if (e.error === 'not-allowed') {
      wantMic = false;
      btnMic.classList.remove('active');
      btnMic.textContent = 'Micro';
      setStatus('Autorisation micro refusee.');
    }
  };

  recognition.onend = () => {
    M.isListening = false;
    if (wantMic) {
      setTimeout(() => {
        try { recognition.start(); } catch (e) {}
      }, 300);
    } else {
      btnMic.classList.remove('active');
      btnMic.textContent = 'Micro';
    }
  };
}

btnMic.addEventListener('click', () => {
  if (!recognition) {
    setStatus('Reconnaissance vocale non supportee sur ce navigateur.');
    return;
  }
  wantMic = !wantMic;
  if (wantMic) {
    try { recognition.start(); } catch (e) {}
  } else {
    try { recognition.stop(); } catch (e) {}
    setStatus('Micro coupe.');
  }
});
