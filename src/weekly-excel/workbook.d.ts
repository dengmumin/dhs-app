import type { ScheduleGroup, WorkbookRow, WorkbookValues } from './types'

export const headers: readonly string[]
export const fields: readonly (keyof WorkbookValues)[]
export function readRows(buffer: ArrayBuffer): Promise<{ rows: WorkbookRow[]; warnings: string[] }>
export function writeRows(groups: (ScheduleGroup & { rows: WorkbookRow[] })[]): Blob
