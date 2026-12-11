import { Capacitor, registerPlugin } from '@capacitor/core'

type SaveResult = 'saved' | 'cancelled' | 'downloaded'
type ShareResult = 'shared' | 'copied' | 'cancelled'

interface AndroidWorkbookSaver {
  save(options: { name: string; content: string }): Promise<{ cancelled: boolean }>
  share(options: { name: string; content: string }): Promise<void>
  openUpdate(): Promise<void>
}

declare global {
  interface Window {
    __TAURI__?: {
      core: {
        invoke(command: string, args?: { name: string; content: string }): Promise<boolean>
      }
    }
  }
}

const android = registerPlugin<AndroidWorkbookSaver>('DhsWorkbookSaver')

export function workbookShareMode(): 'copy' | 'share' | null {
  if (window.__TAURI__) return 'copy'
  if (window.DhsNative || Capacitor.getPlatform() === 'android' || typeof navigator.share === 'function') {
    return 'share'
  }
  return null
}

export function openAndroidUpdate(): Promise<void> {
  return android.openUpdate()
}

function base64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1])
    reader.readAsDataURL(file)
  })
}

async function waitForHarmony(operation: NonNullable<Window['DhsNative']>) {
  for (;;) {
    const status = operation.status()
    if (status !== 'pending') return status
    await new Promise(resolve => setTimeout(resolve, 300))
  }
}

export async function shareWorkbook(file: Blob, name: string): Promise<ShareResult> {
  const harmony = window.DhsNative
  const tauri = window.__TAURI__
  if (harmony) {
    if (harmony.share(name, await base64(file)) && await waitForHarmony(harmony) === 'shared') return 'shared'
    throw new Error('Could not open the HarmonyOS share panel')
  }
  if (tauri) {
    await tauri.core.invoke('copy_weekly_workbook', { name, content: await base64(file) })
    return 'copied'
  }
  if (Capacitor.getPlatform() === 'android') {
    await android.share({ name, content: await base64(file) })
    return 'shared'
  }

  const payload = { files: [new File([file], name, { type: file.type })] }
  if (!navigator.canShare?.(payload)) throw new Error('This browser cannot share Excel files')
  try {
    await navigator.share(payload)
    return 'shared'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    throw error
  }
}

export async function saveWorkbook(file: Blob, name: string): Promise<SaveResult> {
  const harmony = window.DhsNative
  const tauri = window.__TAURI__

  if (harmony) {
    if (!harmony.save(name, await base64(file))) throw new Error('Could not open the save dialog')
    const status = await waitForHarmony(harmony)
    if (status === 'saved' || status === 'cancelled') return status
    throw new Error('Could not write the workbook')
  }
  if (tauri) {
    return await tauri.core.invoke('save_weekly_workbook', { name, content: await base64(file) })
      ? 'saved' : 'cancelled'
  }
  if (Capacitor.getPlatform() === 'android') {
    const result = await android.save({ name, content: await base64(file) })
    return result.cancelled ? 'cancelled' : 'saved'
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return 'downloaded'
}
