import { Capacitor } from '@capacitor/core'
import { openAndroidUpdate } from './weekly-excel/download'

declare const __DHS_VERSION__: string
export const appVersion = __DHS_VERSION__
export const releasesUrl = 'https://github.com/dengmumin/dhs-app/releases'
const releaseApi = 'https://api.github.com/repos/dengmumin/dhs-app/releases/latest'

function platformAsset() {
  if (window.__TAURI__) return 'DHS-Windows-Setup.exe'
  if (window.DhsNative) return 'DHS-Harmony.hap'
  if (Capacitor.getPlatform() === 'android') return 'DHS-Android.apk'
  return null
}

function readVersion(value: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value)
  if (!match) return null
  const version = match.slice(1).map(Number)
  return version.every(Number.isSafeInteger) ? version : null
}

export function isNewer(candidate: string, installed: string): boolean {
  const next = readVersion(candidate)
  const current = readVersion(installed)
  if (!next || !current) return false
  const changed = next.findIndex((value, index) => value !== current[index])
  return changed !== -1 && next[changed] > current[changed]
}

type UpdateCheck = { state: 'latest' | 'unpublished' | 'available' | 'missing'; version?: string }

export async function checkUpdate(): Promise<UpdateCheck> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(releaseApi, { signal: controller.signal, cache: 'no-store' })
    if (response.status === 404) return { state: 'unpublished' }
    if (!response.ok) throw new Error(`Update request failed (${response.status})`)
    const release: { tag_name?: unknown; assets?: { name: string; state: string }[] } = await response.json()
    if (typeof release.tag_name !== 'string' || !readVersion(release.tag_name) || !Array.isArray(release.assets)) {
      throw new Error('Invalid release information')
    }
    if (!isNewer(release.tag_name, appVersion)) return { state: 'latest' }
    const asset = platformAsset()
    const published = asset === null || release.assets.some(item => item.name === asset && item.state === 'uploaded')
    return { state: published ? 'available' : 'missing', version: release.tag_name.replace(/^v/, '') }
  } finally {
    clearTimeout(timeout)
  }
}

export async function openUpdate(): Promise<void> {
  if (window.__TAURI__) {
    await window.__TAURI__.core.invoke('open_app_update')
  } else if (window.DhsNative) {
    if (!window.DhsNative.openUpdate()) throw new Error('Could not open the installer link')
  } else if (Capacitor.getPlatform() === 'android') {
    await openAndroidUpdate()
  } else {
    window.open(releasesUrl, '_blank', 'noopener,noreferrer')
  }
}
