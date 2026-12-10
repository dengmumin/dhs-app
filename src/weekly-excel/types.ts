export type GroupId = '0' | '1' | '2' | '3' | '4' | '5' | '6' | 'week' | 'meeting' | 'focus'

export type ScheduleGroup = { id: GroupId; label: string }

export type WorkbookValues = {
  category: string
  task: string
  owner: string
  time: string
  location: string
  helpers: string
}

export type WorkbookRow = WorkbookValues & {
  source?: number
  invalid?: string[]
}
