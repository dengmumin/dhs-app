import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.dengmumin.dhsapp',
  appName: 'DHS 工具箱',
  webDir: 'dist',
  android: { minWebViewVersion: 100, adjustMarginsForEdgeToEdge: 'auto' },
}

export default config
