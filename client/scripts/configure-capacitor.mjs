import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, '..');
const configPath = path.join(clientDir, 'capacitor.config.json');
const offlineDistPath = path.join(clientDir, 'dist', 'offline.html');

const rawUrl = (process.env.CAP_SERVER_URL || 'https://diploma-with-avii.onrender.com').trim();
const useLocalBundle = rawUrl.toLowerCase() === 'local' || rawUrl === '';
const liveUrl = useLocalBundle ? '' : rawUrl.replace(/\/+$/, '');

const config = {
  appId: 'in.diplomawithavii.app',
  appName: 'Diploma with Avii',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true,
    errorPath: 'offline.html',
    ...(liveUrl ? { url: liveUrl } : {}),
  },
  android: {
    allowMixedContent: true,
  },
};

fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');

if (fs.existsSync(offlineDistPath)) {
  const html = fs.readFileSync(offlineDistPath, 'utf8').replaceAll('__LIVE_APP_URL__', liveUrl);
  fs.writeFileSync(offlineDistPath, html, 'utf8');
}

console.log(
  liveUrl
    ? `Capacitor configured in LIVE URL mode -> ${liveUrl}`
    : 'Capacitor configured in LOCAL BUNDLE mode'
);
