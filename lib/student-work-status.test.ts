import { describe, expect, it } from 'vitest'
import { formatStudentDeadline, studentWorkSeverity, studentDeadline } from './student-work-status'

const now = Date.parse('2026-10-14T10:00:00+07:00')
describe('shared student card and calendar urgency', () => {
  it('completed takes precedence over an overdue deadline', () => {
    expect(studentWorkSeverity('2026-10-13T10:00:00+07:00', true, now)).toBe('done')
  })
  it('uses the same exact 48-hour boundary as the calendar', () => {
    expect(studentWorkSeverity(new Date(now - 1).toISOString(), false, now)).toBe('overdue')
    expect(studentWorkSeverity(new Date(now).toISOString(), false, now)).toBe('soon')
    expect(studentWorkSeverity(new Date(now + 2 * 86400000 - 1).toISOString(), false, now)).toBe('soon')
    expect(studentWorkSeverity(new Date(now + 2 * 86400000).toISOString(), false, now)).toBe('later')
  })
  it.each([null, 'invalid'])('work without a valid deadline remains pending', endAt => {
    expect(studentWorkSeverity(endAt, false, now)).toBe('later')
    expect(studentWorkSeverity(endAt, true, now)).toBe('done')
  })
})

describe('studentDeadline', () => {
  it('prefers the on-time line over the hard close', () => {
    expect(studentDeadline({ due_at: '2026-12-20T10:00:00Z', end_at: '2026-12-25T10:00:00Z' })).toBe('2026-12-20T10:00:00Z')
  })
  it('shows a due-only file assignment as having a deadline', () => {
    expect(studentDeadline({ due_at: '2026-12-20T10:00:00Z', end_at: null })).toBe('2026-12-20T10:00:00Z')
  })
  it('falls back to the close time, then to no deadline', () => {
    expect(studentDeadline({ end_at: '2026-12-25T10:00:00Z' })).toBe('2026-12-25T10:00:00Z')
    expect(studentDeadline({ due_at: null, end_at: null })).toBeNull()
  })
})

describe('formatStudentDeadline', () => {
  it('names the Thai day and clock time', () => {
    expect(formatStudentDeadline('2026-12-20T09:00:00Z')).toBe('20 ธ.ค. 69 16:00')
  })
})
