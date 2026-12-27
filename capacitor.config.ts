import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sarab.game',
  appName: 'سَراب',
  webDir: 'dist',
  backgroundColor: '#231922',
  server: {
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#231922',
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
  android: {
    backgroundColor: '#231922',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
