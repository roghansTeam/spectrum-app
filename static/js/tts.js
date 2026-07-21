/**
 * TTS wrapper for Web Speech API with smart Russian voice selection.
 *
 * Default voices on most devices are mechanical. This module picks the
 * best available russian voice from a priority list of known good ones
 * (Milena, Yulia, Katya — iOS/macOS premium; Google русский — Android/
 * Chrome desktop; Microsoft Irina — Windows).
 */
window.SP = window.SP || {};

(function () {
  // Priority order: try these names first (substring match, case-insensitive).
  // Names cover Apple (Milena/Yulia/Katya/Anna), Google, Microsoft, Yandex.
  const PREFERRED_VOICES = [
    'milena',           // macOS/iOS premium female ru
    'katya',            // iOS enhanced female ru
    'yulia',            // macOS/iOS female ru
    'anna',             // iOS default female ru
    'google русский',   // Android/Chrome desktop
    'google russian',
    'irina',            // Windows Microsoft female
    'pavel',            // Windows Microsoft male
    'maxim',            // Yandex male
  ];

  let cachedVoice = null;
  let logged = false;

  function pickBestVoice() {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const ruVoices = voices.filter((v) =>
      (v.lang || '').toLowerCase().startsWith('ru')
    );

    // 1. Try preferred list — first match wins
    for (const want of PREFERRED_VOICES) {
      const found = ruVoices.find((v) =>
        (v.name || '').toLowerCase().includes(want)
      );
      if (found) return found;
    }

    // 2. Prefer 'localService=false' (cloud, higher quality) when available
    const cloud = ruVoices.find((v) => v.localService === false);
    if (cloud) return cloud;

    // 3. Otherwise — first russian voice we have
    return ruVoices[0] || null;
  }

  function getVoice() {
    if (cachedVoice) return cachedVoice;
    cachedVoice = pickBestVoice();
    if (cachedVoice && !logged) {
      logged = true;
      // Useful for debugging — родитель может прислать что у него
      console.info('[tts] picked voice:', cachedVoice.name,
        '(' + cachedVoice.lang + ',', cachedVoice.localService ? 'local' : 'cloud', ')');
      if (window.SP && window.SP.event) {
        window.SP.event('tts_voice_picked', {
          name: cachedVoice.name,
          lang: cachedVoice.lang,
          local: cachedVoice.localService,
        });
      }
    }
    return cachedVoice;
  }

  // Voices may load asynchronously — listen and re-pick
  if (window.speechSynthesis) {
    if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
      window.speechSynthesis.onvoiceschanged = () => {
        cachedVoice = null;
        getVoice(); // trigger re-pick + log
      };
    }
    // Force voice list initialization on some browsers
    window.speechSynthesis.getVoices();
  }

  window.SP.tts = {
    speak(text) {
      if (!window.speechSynthesis || !text) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      // Warmer tone: slightly slower + slightly higher pitch
      u.rate = 0.92;
      u.pitch = 1.05;
      u.volume = 1.0;
      const voice = getVoice();
      if (voice) u.voice = voice;
      window.speechSynthesis.speak(u);
    },
    getCurrentVoiceName() {
      const v = getVoice();
      return v ? v.name : null;
    },
    listVoices() {
      if (!window.speechSynthesis) return [];
      return window.speechSynthesis.getVoices()
        .filter((v) => (v.lang || '').toLowerCase().startsWith('ru'))
        .map((v) => ({ name: v.name, lang: v.lang, local: v.localService }));
    },
  };
})();
