#!/usr/bin/env node
/**
 * Yayın öncesi yapılandırma kontrolü: `npm run check:release`
 *
 * production (ve istenirse preview) profilinin env'inde:
 *  - EXPO_PUBLIC_API_URL tanımlı, `https://` ile başlıyor ve REPLACE_WITH_ yer tutucusu içermiyor
 *  - sürüm alanları (version / buildNumber / versionCode) mevcut
 * Yer tutucu bırakıldıysa çıkış kodu 1 (CI/yayın akışını durdurur).
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const eas = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;

const profiles = process.argv.includes('--with-preview') ? ['preview', 'production'] : ['production'];
const problems = [];

for (const name of profiles) {
  const env = (eas.build?.[name]?.env) ?? {};
  const url = env.EXPO_PUBLIC_API_URL;
  if (!url) {
    problems.push(`[${name}] EXPO_PUBLIC_API_URL eas.json'da yok (EAS env değişkeni olarak veriyorsanız bu satırı kaldırıp uyarıyı yok sayın).`);
  } else if (/REPLACE_WITH_/.test(url)) {
    problems.push(`[${name}] EXPO_PUBLIC_API_URL hâlâ yer tutucu: ${url}`);
  } else if (!/^https:\/\//i.test(url)) {
    problems.push(`[${name}] EXPO_PUBLIC_API_URL https:// ile başlamalı: ${url}`);
  }
}

if (!app.version) problems.push('app.json: expo.version eksik');
if (!app.ios?.buildNumber) problems.push('app.json: ios.buildNumber eksik');
if (!app.android?.versionCode) problems.push('app.json: android.versionCode eksik');

if (problems.length) {
  console.error('Yayın yapılandırması hazır değil:\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log(`Yayın yapılandırması tamam (v${app.version}, build ${app.ios.buildNumber}/${app.android.versionCode}).`);
