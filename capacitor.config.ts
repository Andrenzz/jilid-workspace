import type { CapacitorConfig } from '@capacitor/cli';

const envLiveUrl = process.env.JILID_LIVE_URL?.trim();
const liveUrl =
  envLiveUrl === 'offline'
    ? ''
    : envLiveUrl || 'https://jilid-workspace.vercel.app';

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
  android: {
    adjustMarginsForEdgeToEdge: 'force',
    backgroundColor: '#F6F1E9',
  },
};

export default config;
