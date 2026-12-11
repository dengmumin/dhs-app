export {}

export type SharedWorkbook = { name: string; content: string } | { error: string }

declare global {
  interface Window {
    DhsNative?: {
      read(): string
      write(value: string): boolean
      save(name: string, content: string): boolean
      share(name: string, content: string): boolean
      status(): 'pending' | 'saved' | 'shared' | 'cancelled' | 'error'
      openUpdate(): boolean
      takeSharedWorkbook?(): string
    }
  }
}
