export {}

declare global {
  interface Window {
    DhsNative?: {
      read(): string
      write(value: string): boolean
      save(name: string, content: string): boolean
      status(): 'pending' | 'saved' | 'cancelled' | 'error'
      openUpdate(): boolean
    }
  }
}
