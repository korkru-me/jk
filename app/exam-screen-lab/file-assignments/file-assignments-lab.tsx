'use client'

import { useState } from 'react'
import { FileAssignmentForm } from '@/components/assignments/file-assignment-form'
import { FileAssignmentStudent } from '@/components/assignments/file-assignment-student'
import { EMPTY_FILE_ASSIGNMENT_RESPONSE, fileAssignmentWithdrawalError, serializeFileAssignmentResponse, type FileAssignmentView } from '@/lib/file-assignment'
import { SubmissionAnswerReview } from '@/components/student/submission-answer-review'
import { classifySubmissionTiming, normalizeAssignmentLateSchedule } from '@/lib/late-submission'
import { ShellClient } from '@/components/layout/shell-client'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import { composeDescription, EMPTY_META } from '@/app/(app)/classrooms/_components/classroom-meta'

const CLASSROOM = { id: '10000000-0000-4000-8000-000000000001', name: 'ฟิสิกส์ ม.4/1 (ตัวอย่าง)', description: composeDescription({ ...EMPTY_META, cover: 'orange', iconKey: 'physics', gradeLevel: 'ม.4/1', academicTerm: '2/2569' }) }
const CLASSROOMS = [CLASSROOM, ...Array.from({ length: 7 }, (_, index) => ({
  id: `10000000-0000-4000-8000-00000000000${index + 2}`,
  name: `ฟิสิกส์ ม.4/${index + 2} (ตัวอย่าง)`,
  description: composeDescription({ ...EMPTY_META, cover: 'blue', iconKey: 'physics', gradeLevel: `ม.4/${index + 2}`, academicTerm: '2/2569' }),
}))]
const ASSIGNMENT = '20000000-0000-4000-8000-000000000001'

/** Every callback is in-memory; neither auth nor Storage is contacted. */
export function FileAssignmentsLab({ serverNow, mode = 'context' }: { serverNow: string; mode?: 'context' | 'global' | 'locked' }) {
  const [view, setView] = useState<FileAssignmentView | null>(null)
  const [role, setRole] = useState<'create' | 'teacher' | 'student'>('create')
  const [score, setScore] = useState('10')
  const [expired, setExpired] = useState(false)
  const [recipientIds, setRecipientIds] = useState<string[]>([])
  const [groupViewer, setGroupViewer] = useState('ตัวแทน')
  // "พ้นกำหนดส่ง" moves the on-time line an hour into the past, so a
  // (re)submission from then on is classified late exactly as on the server.
  const dueAt = view && (expired ? new Date(Date.parse(serverNow) - 3_600_000).toISOString() : view.dueAt)
  const schedule = dueAt ? normalizeAssignmentLateSchedule({ dueAt, endAt: view?.endAt ?? null, bands: [{ starts_at: dueAt, label: 'ส่งช้า', color: 'orange' }] }, { requireClose: false }) : null
  const current = view ? { ...view, dueAt, withdrawalError: view.submission ? fileAssignmentWithdrawalError({
    assignmentStatus: view.status, submissionStatus: view.submission.status,
    dueAt, endAt: view.endAt,
    reviewed: view.submission.status === 'graded', submissionMode: view.groupWork ? 'group' : 'solo',
  }, Date.parse(serverNow)) : null,
    timing: view.submission?.submittedAt && dueAt && schedule && 'value' in schedule
      ? classifySubmissionTiming({ dueAt, endAt: view.endAt, bands: schedule.value.bands, submittedAt: view.submission.submittedAt })
      : undefined } : null

  return <ShellClient user={{ id: 'local-file-teacher', email: 'file-lab@example.invalid', full_name: 'ครูตัวอย่าง', role: 'teacher' }} initialUnreadCount={0} notificationsEnabled={false}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">LOCAL · ข้อมูลจำลอง · ไฟล์อยู่ในเครื่อง ไม่บันทึกข้อมูลขึ้นระบบ</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => {
          setExpired(false)
          setView({ id: ASSIGNMENT, title: 'ใบงานฟิสิกส์ — ตัวอย่างแนบไฟล์', classroomId: CLASSROOM.id,
            instructions: '<p>อ่านใบงาน PDF แล้วแสดงวิธีทำในรูปแบบที่สะดวก</p>',
            attachments: ['/exam-screen-lab/grading-workspace/assets/file-0.pdf'], maxScore: 10,
            status: 'published', startAt: null, dueAt: new Date(Date.parse(serverNow) + 2 * 86_400_000).toISOString(), endAt: null, submission: null, withdrawalError: null })
          setRole('student')
        }}>เปิดตัวอย่างงานพร้อม PDF</Button>
        {view && <><Button size="sm" variant="outline" onClick={() => setRole('student')}>มุมมองนักเรียน</Button><Button size="sm" variant="outline" onClick={() => setRole('teacher')}>มุมมองครูตรวจงาน</Button>
          <Button size="sm" variant="outline" aria-pressed={expired} onClick={() => setExpired(value => !value)}>{expired ? 'กลับไปก่อนกำหนดส่ง' : 'จำลองพ้นกำหนดส่ง'}</Button></>}
        <Button size="sm" variant="ghost" onClick={() => { setView(null); setExpired(false); setRole('create') }}>สร้างตัวอย่างใหม่</Button>
      </div>
    </div>
    {role !== 'create' && <p role="status" className="mb-2 text-sm" data-local-file-recipients>มอบหมายตัวอย่างให้: {CLASSROOMS.filter(room => recipientIds.includes(room.id)).map(room => room.name).join(', ')}</p>}
    {current?.groupMembers && role === 'student' && <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="สมาชิกที่เปิดดูผลจำลอง">
      <span className="text-sm text-muted-foreground">เปิดดูผลในชื่อ</span>
      {current.groupMembers.map(name => <Button key={name} size="sm" variant={groupViewer === name ? 'navigation' : 'outline'} onClick={() => setGroupViewer(name)}>{name}</Button>)}
      <span className="text-xs text-muted-foreground">ข้อมูลจำลองใช้ผลส่งงานร่วมกันหนึ่งชุด</span>
    </div>}
    {role === 'create' ? <FileAssignmentForm classrooms={CLASSROOMS} preselectedClassroomId={mode === 'global' ? undefined : CLASSROOM.id} localOnly
      editing={mode === 'locked'} contentLocked={mode === 'locked'}
      initial={mode === 'locked' ? { title: 'งานเผยแพร่แล้ว (ตัวอย่าง)', instructions: '<p>คำสั่งที่นักเรียนได้รับแล้ว</p>', classroom_ids: [CLASSROOM.id], status: 'published' } : undefined}
      onCreate={async input => {
      setRecipientIds(input.classroom_ids)
      setView({ id: ASSIGNMENT, title: input.title, classroomId: CLASSROOM.id, instructions: input.instructions,
        attachments: input.attachment_urls, maxScore: input.max_score, status: input.status,
        startAt: null, dueAt: input.due_at, endAt: null,
        submission: null, withdrawalError: null,
        ...(input.submission_mode === 'group' ? { groupWork: {
          min: input.group_min_members!, max: input.group_max_members!,
          rooms: [{ id: CLASSROOM.id, name: CLASSROOM.name, students: Array.from({ length: 6 }, (_, index) => ({ id: `local-peer-${index + 1}`, name: `เพื่อนตัวอย่าง ${index + 1}` })) }],
        } } : {}),
      })
      setGroupViewer('ตัวแทน')
      setScore(String(input.max_score))
      setRole('student')
      return { success: true }
    }} /> : current && role === 'student' ? <FileAssignmentStudent key={`${current.submission?.id}:${current.submission?.status}`} view={current} localOnly
      onStart={async () => { setView(value => ({ ...value!, submission: { id: '30000000-0000-4000-8000-000000000001', answerId: '40000000-0000-4000-8000-000000000001', status: 'in_progress', response: EMPTY_FILE_ASSIGNMENT_RESPONSE, score: null, submittedAt: null } })) }}
      onSave={async response => { setView(value => ({ ...value!, submission: { ...value!.submission!, response } })) }}
      onSubmit={async group => { setView(value => ({ ...value!, submission: { ...value!.submission!, status: 'submitted', submittedAt: new Date().toISOString() },
        ...(group ? { groupMembers: ['ตัวแทน', ...value!.groupWork!.rooms.find(room => room.id === group.classroomId)!.students.filter(student => group.peers.includes(student.id)).map(student => student.name)] } : {}),
      })) }}
      onWithdraw={async () => { setView(value => ({ ...value!, submission: { ...value!.submission!, status: 'in_progress', submittedAt: null } })) }}
    /> : current ? <Card padding="md" className="flex flex-col gap-3">
      <h1 className="text-xl font-bold">{current.title}</h1><p className="text-sm">คะแนนเต็มทั้งงาน {current.maxScore} คะแนน</p>
      {current.groupMembers && <p className="text-sm">สมาชิก: {current.groupMembers.join(', ')} · บันทึกคะแนนครั้งเดียวให้ทุกคนเท่ากัน</p>}
      {current.submission?.status === 'submitted' ? <>
        <SubmissionAnswerReview questionType="file_upload" extraData={{ file_assignment_id: ASSIGNMENT }}
          studentAnswer={serializeFileAssignmentResponse(current.submission.response)} correctAnswer={null}
          isCorrect={null} answerParts={null} answerUnit={null} mcqOptions={null} workImages={null} />
        <Field><FieldLabel htmlFor="local-file-grade">คะแนนรวมทั้งงาน</FieldLabel><Input id="local-file-grade" type="number" min="0" max={current.maxScore} step="any" value={score} onChange={event => setScore(event.target.value)} /></Field>
        <Button disabled={!score.trim() || !Number.isFinite(Number(score)) || Number(score) < 0 || Number(score) > current.maxScore} onClick={() => {
          setView(value => ({ ...value!, submission: { ...value!.submission!, status: 'graded', score: Number(score) } })); setRole('student')
        }}>จำลองบันทึกคะแนน</Button>
      </> : <p className="text-sm text-muted-foreground">{current.submission?.status === 'graded' ? 'ครูตรวจแล้ว' : 'นักเรียนยังไม่ได้ส่งงาน'}</p>}
    </Card> : null}
  </ShellClient>
}
