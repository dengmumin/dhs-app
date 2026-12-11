import { Capacitor } from '@capacitor/core'

const cacheName = 'dhs-web-shared-workbooks-v1'
const maxAge = 60 * 60 * 1000

export const isWeb = Capacitor.getPlatform() === 'web' && !window.__TAURI__ && !window.DhsNative

export async function initializeWebShare(): Promise<File | { error: string } | undefined> {
  if (window.isSecureContext && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.register(new URL('./share-worker.js', document.baseURI)).catch(() => {})
  }

  const url = new URL(location.href)
  const shareId = url.searchParams.get('dhs-share')
  if (shareId === null) return

  const cacheKey = new URL(url.href)
  cacheKey.hash = ''
  url.searchParams.delete('dhs-share')
  history.replaceState(history.state, '', url)

  if (shareId === 'invalid') return { error: '请一次分享一个 25 MB 以内的 .xlsx 文件。' }
  if (shareId === 'failed') return { error: '无法读取分享的 Excel，请重新分享文件。' }

  const expired = { error: '分享的文件已失效，请重新分享 Excel。' }
  if (!/^\d{13}-[0-9a-f-]{36}$/.test(shareId)) return expired

  try {
    const cache = await caches.open(cacheName)
    const response = await cache.match(cacheKey.href)
    if (!response || !(await cache.delete(cacheKey.href)) ||
        Date.now() - Number(shareId.split('-')[0]) > maxAge) return expired

    const name = response.headers.get('X-Workbook-Name')
    if (!name) return expired
    return new File([await response.blob()], decodeURIComponent(name))
  } catch {
    return { error: '无法读取分享的 Excel，请重新分享文件。' }
  }
}
