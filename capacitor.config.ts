import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'vn.vihanh.app',
  appName: 'Vi Hành',
  webDir: 'dist-app',
  // giữ định vị chạy quá 5 phút khi tắt màn hình, theo hướng dẫn của plugin background-geolocation
  android: { useLegacyBridge: true },
  plugins: { LocalNotifications: { iconColor: '#D7263D' } },
};
export default config;
