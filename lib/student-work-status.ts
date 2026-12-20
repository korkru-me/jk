import type { Severity } from './calendar-display'

export const STUDENT_WORK_STATUS_LABEL: Record<Severity, string> = {
  overdue: 'เลยกำหนดส่งแล้ว',
  soon: 'ใกล้กำหนดส่ง',
  later: 'ยังไม่ถึงกำหนดส่ง',
  done: 'ส่งแล้ว',
}
export const STUDENT_WORK_STATUS_DESCRIPTION: Record<Severity, string> = {
  overdue: 'เลยกำหนดส่งแล้ว และยังทำไม่ครบเงื่อนไข',
  soon: 'ใกล้กำหนดส่งภายใน 48 ชั่วโมง',
  later: 'ยังไม่ถึงกำหนดส่ง หรือไม่มีกำหนดส่ง',
  done: 'ส่งแล้วและทำครบเงื่อนไขของงาน',
}

/** What a student sees as "กำหนดส่ง": the on-time line (`due_at`) when the
 * teacher set one, otherwise the hard close (`end_at`). Work with only a due
 * time (e.g. งานอัปโหลดไฟล์) still has a deadline on every student surface. */
export function studentDeadline(row: { due_at?: string | null; end_at?: string | null }): string | null {
  return row.due_at || row.end_at || null
}

/** The same status scale drives calendar dots and classroom card borders. */
export function studentWorkSeverity(endAt: string | null, completed: boolean, now: number): Severity {
  if (completed) return 'done'
  const deadline = endAt ? Date.parse(endAt) : NaN
  if (!Number.isFinite(deadline)) return 'later'
  const diff = deadline - now
  return diff < 0 ? 'overdue' : diff < 2 * 86400000 ? 'soon' : 'later'
}
