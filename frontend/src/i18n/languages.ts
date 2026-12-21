export type Language = {
  /** Code understood by Google Website Translator. */
  code: string;
  /** Name in English, used for search. */
  name: string;
  /** Name in the language itself, shown to the user. */
  native: string;
  /** Short badge shown in the compact switcher. */
  badge: string;
};

export const DEFAULT_LANGUAGE = "en";

export const LANGUAGES: Language[] = [
  { code: "en", name: "English", native: "English", badge: "EN" },
  { code: "es", name: "Spanish", native: "Español", badge: "ES" },
  { code: "fr", name: "French", native: "Français", badge: "FR" },
  { code: "de", name: "German", native: "Deutsch", badge: "DE" },
  { code: "pt", name: "Portuguese", native: "Português", badge: "PT" },
  { code: "it", name: "Italian", native: "Italiano", badge: "IT" },
  { code: "nl", name: "Dutch", native: "Nederlands", badge: "NL" },
  { code: "ru", name: "Russian", native: "Русский", badge: "RU" },
  { code: "uk", name: "Ukrainian", native: "Українська", badge: "UK" },
  { code: "pl", name: "Polish", native: "Polski", badge: "PL" },
  { code: "tr", name: "Turkish", native: "Türkçe", badge: "TR" },
  { code: "ar", name: "Arabic", native: "العربية", badge: "AR" },
  { code: "iw", name: "Hebrew", native: "עברית", badge: "HE" },
  { code: "fa", name: "Persian", native: "فارسی", badge: "FA" },
  { code: "ur", name: "Urdu", native: "اردو", badge: "UR" },
  { code: "hi", name: "Hindi", native: "हिन्दी", badge: "HI" },
  { code: "bn", name: "Bengali", native: "বাংলা", badge: "BN" },
  { code: "zh-CN", name: "Chinese (Simplified)", native: "简体中文", badge: "ZH" },
  { code: "zh-TW", name: "Chinese (Traditional)", native: "繁體中文", badge: "TW" },
  { code: "ja", name: "Japanese", native: "日本語", badge: "JA" },
  { code: "ko", name: "Korean (South Korea)", native: "한국어", badge: "KO" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt", badge: "VI" },
  { code: "th", name: "Thai", native: "ไทย", badge: "TH" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", badge: "ID" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu", badge: "MS" },
  { code: "tl", name: "Filipino", native: "Filipino", badge: "FIL" },
  { code: "sw", name: "Swahili", native: "Kiswahili", badge: "SW" },
  { code: "yo", name: "Yoruba", native: "Yorùbá", badge: "YO" },
  { code: "ig", name: "Igbo", native: "Igbo", badge: "IG" },
  { code: "ha", name: "Hausa", native: "Hausa", badge: "HA" },
  { code: "am", name: "Amharic", native: "አማርኛ", badge: "AM" },
  { code: "zu", name: "Zulu", native: "isiZulu", badge: "ZU" },
  { code: "af", name: "Afrikaans", native: "Afrikaans", badge: "AF" },
  { code: "el", name: "Greek", native: "Ελληνικά", badge: "EL" },
  { code: "sv", name: "Swedish", native: "Svenska", badge: "SV" },
  { code: "da", name: "Danish", native: "Dansk", badge: "DA" },
  { code: "no", name: "Norwegian", native: "Norsk", badge: "NO" },
  { code: "fi", name: "Finnish", native: "Suomi", badge: "FI" },
  { code: "cs", name: "Czech", native: "Čeština", badge: "CS" },
  { code: "ro", name: "Romanian", native: "Română", badge: "RO" },
  { code: "hu", name: "Hungarian", native: "Magyar", badge: "HU" },
];

export function findLanguage(code: string | null | undefined) {
  return LANGUAGES.find((item) => item.code === code) ?? LANGUAGES[0];
}

export function isSupported(code: string | null | undefined): code is string {
  return Boolean(code) && LANGUAGES.some((item) => item.code === code);
}
