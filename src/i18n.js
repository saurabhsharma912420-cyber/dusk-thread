// UI copy. Language comes only from ytgame.system.getLanguage().
// The Playables i18n rules forbid navigator.language, so outside YouTube
// the game stays in English unless the SDK returns a language tag.

const STRINGS = {
  en: {
    title: "Dusk Thread",
    score: "Score",
    best: "Best",
    over: "String snapped",
    resume: "Resume",
    again: "Again",
    pause: "Pause",
  },
  hi: {
    title: "संध्या डोर",
    score: "अंक",
    best: "सर्वश्रेष्ठ",
    over: "डोर टूट गई",
    resume: "जारी रखें",
    again: "फिर से",
    pause: "रोकें",
  },
};

let locale = "en";

export function setLocale(tag) {
  const value = String(tag || "en").toLowerCase();
  locale = value.startsWith("hi") ? "hi" : "en";
  document.documentElement.lang = locale;
}

export function t(key) {
  return STRINGS[locale][key] || STRINGS.en[key] || key;
}

export function getLocale() {
  return locale;
}
