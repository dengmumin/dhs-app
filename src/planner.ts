export type PlanItem = {
  id: string
  date: string
  title: string
  notes: string
  done: boolean
}

const storageKey = 'dhs.weekly-planner.v1'

export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export function startOfWeek(date: Date): Date {
  const monday = addDays(date, -((date.getDay() + 6) % 7))
  monday.setHours(0, 0, 0, 0)
  return monday
}

function isPlanItem(value: unknown): value is PlanItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<PlanItem>
  return typeof item.id === 'string' && typeof item.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date) && typeof item.title === 'string' &&
    typeof item.notes === 'string' && typeof item.done === 'boolean'
}

export function loadItems(): PlanItem[] {
  const bridge = window.DhsNative
  const value = bridge ? bridge.read() : localStorage.getItem(storageKey)
  if (value === '') throw new Error('Empty planner record')
  if (value === null) return []
  const items: unknown = JSON.parse(value)
  if (!Array.isArray(items) || !items.every(isPlanItem)) throw new Error('Invalid planner record')
  return items
}

export function saveItems(items: PlanItem[]): void {
  const value = JSON.stringify(items)
  const bridge = window.DhsNative
  if (bridge) {
    if (!bridge.write(value)) throw new Error('Planner write failed')
  } else {
    localStorage.setItem(storageKey, value)
  }
}
