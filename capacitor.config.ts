import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.dougbr.alte',
  appName: 'Velha',
  webDir: 'dist',
  backgroundColor: '#ffe94e',
  android: {
    // Only `npm run cap` against a server on this Mac sets it: that server speaks plain HTTP.
    allowMixedContent: process.env.CAP_HTTP_SERVER === 'true',
  },
};

export default config;
