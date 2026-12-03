import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import es from "./locales/es.json";

const stored = localStorage.getItem("language");
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, es: { translation: es } },
  lng: stored ?? navigator.language,
  fallbackLng: "en",
  supportedLngs: ["en", "es"],
  interpolation: { escapeValue: false },
});
function updateLanguage() {
  document.documentElement.lang = i18n.resolvedLanguage ?? "en";
  document.documentElement.dir = i18n.dir(document.documentElement.lang);
}
updateLanguage();
i18n.on("languageChanged", updateLanguage);
export default i18n;
