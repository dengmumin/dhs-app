import type { GroupId, ScheduleGroup, WorkbookRow } from './types'

export const groups: readonly ScheduleGroup[]
export const dayMs: number
export function suggest(row: WorkbookRow, week: number): { group: GroupId | null; problems: string[] }
export function inferWeek(rows: WorkbookRow[], reference?: number): number
export function monday(date: number): number
export function iso(date: number): string
export function parseIso(date: string): number | null
