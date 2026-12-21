import { describe, expect, it } from 'vitest'
import { EMPTY_FILE_ASSIGNMENT_RESPONSE, fileAssignmentGroupSettings, fileAssignmentDescription, fileAssignmentQuestionOwner, fileAssignmentSubmitError, fileAssignmentWithdrawalError, isFileAssignment, parseFileAssignmentResponse, serializeFileAssignmentResponse, submissionFileLimitError } from './file-assignment'
import { sanitizeRichTextForStorage } from './rich-text-sanitize'

const ID = '11111111-1111-4111-8111-111111111111'
const files = (count: number) => Array.from({ length: count }, (_, index) => ({ url: `https://test.invalid/${index}.pdf`, name: `${index}.pdf`, type: 'application/pdf' }))

describe('direct file assignment responses', () => {
  it('reads file-only work in its original shape and round-trips mixed work', () => {
    const existing = { ...EMPTY_FILE_ASSIGNMENT_RESPONSE, files: files(1) }
    expect(parseFileAssignmentResponse(JSON.stringify(files(1)))).toEqual(existing)
    expect(serializeFileAssignmentResponse(existing)).toBe(JSON.stringify(files(1)))
    const mixed = { ...existing, text: 'คำตอบบรรทัดแรก\nและบรรทัดสอง', link: 'https://example.org/work?id=1#answer' }
    expect(parseFileAssignmentResponse(serializeFileAssignmentResponse(mixed))).toEqual(mixed)
  })

  it.each(['javascript:alert(1)', 'data:text/html,foo', '//example.org', 'https://user:pw@example.org/', 'https://exa\nmple.org'])('rejects unsafe or incomplete links %s', link => {
    const answer = serializeFileAssignmentResponse({ ...EMPTY_FILE_ASSIGNMENT_RESPONSE, link })
    expect(parseFileAssignmentResponse(answer)).toBeNull()
  })

  it('rejects empty or oversized work while still reading historical file lists', () => {
    expect(fileAssignmentSubmitError(parseFileAssignmentResponse('[]'))).not.toBeNull()
    expect(fileAssignmentSubmitError({ ...EMPTY_FILE_ASSIGNMENT_RESPONSE, text: '  \n  ' })).not.toBeNull()
    const old = parseFileAssignmentResponse(JSON.stringify(files(11)))
    expect(old?.files).toHaveLength(11)
    expect(fileAssignmentSubmitError(old)).toContain('10 ไฟล์')
  })
})
describe('assignment-owned file instructions', () => {
  it('binds the hidden marker and private prompt to one exact assignment', () => {
    const description = fileAssignmentDescription(ID, '<p>ทำใบงานให้ครบ</p>')
    expect(isFileAssignment({ id: ID, description })).toBe(true)
    expect(isFileAssignment({ id: 'other', description })).toBe(false)
    expect(isFileAssignment({ description: '<p>งานอัปโหลดไฟล์</p>' })).toBe(false)
    expect(fileAssignmentQuestionOwner({ file_assignment_id: ID })).toBe(ID)
    expect(fileAssignmentQuestionOwner({ file_assignment_id: 'anything' })).toBeNull()
    expect(sanitizeRichTextForStorage(description)).not.toContain('korkru:file-assignment')
    expect(sanitizeRichTextForStorage(description)).toContain('ทำใบงานให้ครบ')
  })
  it('accepts ten new files and rejects an eleventh without losing legacy responses', () => {
    expect(submissionFileLimitError(files(10))).toBeNull()
    expect(submissionFileLimitError(files(11))).toContain('10 ไฟล์')
    expect(submissionFileLimitError(files(12), files(12))).toBeNull()
    expect(submissionFileLimitError(files(11), files(12))).toBeNull()
    expect(submissionFileLimitError([...files(11), { url: 'new', name: 'new.pdf', type: 'application/pdf' }], files(12))).not.toBeNull()
    expect(submissionFileLimitError([...files(10), files(1)[0]])).toBeNull()
  })
})

describe('file assignment withdrawal', () => {
  const now = Date.parse('2026-11-02T05:00:00Z')
  const valid = { assignmentStatus: 'published', submissionStatus: 'submitted', dueAt: '2026-11-02T06:00:00Z', endAt: '2026-11-02T07:00:00Z', reviewed: false }
  it('allows withdrawal before both deadlines while the teacher has not reviewed', () => {
    expect(fileAssignmentWithdrawalError(valid, now)).toBeNull()
  })
  it('blocks reviewed work even when it received zero points', () => {
    expect(fileAssignmentWithdrawalError({ ...valid, reviewed: true }, now)).toContain('ครูตรวจงานแล้ว')
    expect(fileAssignmentWithdrawalError({ ...valid, submissionStatus: 'graded' }, now)).toContain('ครูตรวจงานแล้ว')
  })
  it('keeps resubmission open after the due time; the new submission is classified late', () => {
    expect(fileAssignmentWithdrawalError(valid, Date.parse(valid.dueAt))).toBeNull()
    expect(fileAssignmentWithdrawalError(valid, Date.parse(valid.dueAt) + 30 * 60_000)).toBeNull()
    expect(fileAssignmentWithdrawalError({ ...valid, endAt: null }, Date.parse('2027-01-01T00:00:00Z'))).toBeNull()
  })
  it('blocks at the exact close time, when closed, and when already withdrawn', () => {
    expect(fileAssignmentWithdrawalError(valid, Date.parse(valid.endAt))).toContain('ปิดรับ')
    expect(fileAssignmentWithdrawalError({ ...valid, assignmentStatus: 'closed' }, now)).toContain('ปิดรับ')
    expect(fileAssignmentWithdrawalError({ ...valid, submissionStatus: 'in_progress' }, now)).toContain('ไม่ได้อยู่ในสถานะส่งแล้ว')
    expect(fileAssignmentWithdrawalError({ ...valid, endAt: 'invalid' }, now)).toContain('ปิดรับ')
  })
  it('still blocks group work, which is shared by every member', () => {
    expect(fileAssignmentWithdrawalError({ ...valid, submissionMode: 'group' }, now)).toContain('งานกลุ่ม')
  })
})


describe('file assignment group settings', () => {
  it('defaults to solo and discards stale group limits', () => {
    expect(fileAssignmentGroupSettings({ group_min_members: 3, group_max_members: 5 })).toEqual({ submission_mode: 'solo', group_min_members: null, group_max_members: null })
  })
  it.each([[2, 2], [3, 5], [2, 300]])('accepts valid inclusive limits %i–%i', (min, max) => {
    expect(fileAssignmentGroupSettings({ submission_mode: 'group', group_min_members: min, group_max_members: max })).toEqual({ submission_mode: 'group', group_min_members: min, group_max_members: max })
  })
  it.each([[1, 5], [3, 2], [3, 301], [2.5, 5], [3, 5.5], [NaN, 5], [3, Infinity], [null, null]])('rejects invalid limits %s–%s', (min, max) => {
    expect(fileAssignmentGroupSettings({ submission_mode: 'group', group_min_members: min, group_max_members: max })).toHaveProperty('error')
  })
})
