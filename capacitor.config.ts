import type { CapacitorConfig } from '@capacitor/cli';

const liveUrl = process.env.JILID_LIVE_URL?.trim();

const config: CapacitorConfig = {
  appId: 'app.jilid.workspace',
  appName: 'Jilid',
  webDir: 'dist',
  server: liveUrl
    ? {
        url: liveUrl,
        cleartext: liveUrl.startsWith('http://'),
      }
    : {
        androidScheme: 'http',
        cleartext: true,
      },
};

export default config;
