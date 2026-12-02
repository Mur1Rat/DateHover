'use strict';

const TEXT = {
  en: {
    hint: 'Select a date or time on any page and hold <kbd>Ctrl</kbd>.',
    label: 'Panel language',
    auto: 'Automatic',
    note: 'Dates are recognized in both English and Turkish.'
  },
  tr: {
    hint: 'Sayfada bir tarih ya da saat seçip <kbd>Ctrl</kbd>\'ye basılı tutun.',
    label: 'Panel dili',
    auto: 'Otomatik',
    note: 'Tarihler hem Türkçe hem İngilizce tanınır.'
  }
};
const NAMES = { en: 'English', tr: 'Türkçe' };

const sys = (chrome.i18n.getUILanguage() || navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';

function render(pref) {
  const lang = pref === 'en' || pref === 'tr' ? pref : sys;
  const t = TEXT[lang];
  document.documentElement.lang = lang;
  document.getElementById('hint').innerHTML = t.hint; // sabit metin, kullanıcı girdisi değil
  document.getElementById('label').textContent = t.label;
  document.getElementById('autoLabel').textContent = `${t.auto} (${NAMES[sys]})`;
  document.getElementById('note').textContent = t.note;
  for (const r of document.querySelectorAll('input[name="lang"]')) r.checked = r.value === pref;
}

chrome.storage.sync.get({ lang: 'auto' }, v => render(v.lang || 'auto'));

document.addEventListener('change', e => {
  if (e.target.name !== 'lang') return;
  chrome.storage.sync.set({ lang: e.target.value });
  render(e.target.value);
});
