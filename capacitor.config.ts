import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.xixcc.pervane',
  appName: 'Pervane',
  webDir: 'dist',
  backgroundColor: '#0f2a2c',
  ios: { contentInset: 'never', scrollEnabled: false },
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: '#0f2a2c', showSpinner: false },
  },
};

export default config;
