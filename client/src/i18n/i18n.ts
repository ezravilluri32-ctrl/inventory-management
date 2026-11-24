import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { resources } from './resources'

const storedLanguage =
  typeof window === 'undefined' ? null : window.localStorage.getItem('dukaan-language')

void i18n.use(initReactI18next).init({
  resources,
  lng: storedLanguage === 'te' ? 'te' : 'en',
  fallbackLng: 'en',
  keySeparator: false,
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
