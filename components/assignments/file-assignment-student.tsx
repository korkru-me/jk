'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { FileUp, Paperclip } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RichText } from '@/components/ui/rich-text'
import { Textarea } from '@/components/ui/textarea'
import { FileAssignmentTextAndLink } from './file-assignment-text-and-link'
import { InstructionAttachment } from './instruction-attachment'
import { FileSubmissionUpload } from '@/components/exam/file-submission-upload'
import { saveAnswer } from '@/lib/actions/submissions'
import { startFileAssignment, submitFileAssignment, withdrawFileAssignment } from '@/lib/actions/file-assignments'
import {
  EMPTY_FILE_ASSIGNMENT_RESPONSE,
  MAX_FILE_ASSIGNMENT_LINK_LENGTH,
  MAX_FILE_ASSIGNMENT_TEXT_LENGTH,
  fileAssignmentSubmitError,
  hasFileAssignmentResponse,
  normalizeFileAssignmentLink,
  serializeFileAssignmentResponse,
  type FileAssignmentResponse,
  type FileAssignmentView,
} from '@/lib/file-assignment'
import type { SubmittedFile } from '@/lib/types'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { ExerciseGroupPicker } from '@/components/exam/exercise-group-picker'
import { exerciseGroupSelectionError, type ExerciseGroupSelection } from '@/lib/exercise-group'

interface Props {
  view: FileAssignmentView
  localOnly?: boolean
  onStart?: () => Promise<{ error?: string } | void>
  onSave?: (response: FileAssignmentResponse) => Promise<{ error?: string } | void>
  onSubmit?: (group?: ExerciseGroupSelection) => Promise<{ error?: string } | void>
  onWithdraw?: () => Promise<{ error?: string } | void>
}

const dateTime = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' })

export function FileAssignmentStudent({ view, localOnly = false, onStart, onSave, onSubmit, onWithdraw }: Props) {
  const router = useRouter()
  const [saved, setSaved] = useState(view.submission?.response ?? EMPTY_FILE_ASSIGNMENT_RESPONSE)
  const [draft, setDraft] = useState(saved)
  const [groupSelection, setGroupSelection] = useState<ExerciseGroupSelection>({ classroomId: view.groupWork?.rooms[0]?.id ?? '', peers: [] })
  const groupError = view.groupWork ? exerciseGroupSelectionError(view.groupWork, groupSelection) : null
  const [attachmentBusy, setAttachmentBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [confirm, confirmation] = useConfirm()
  const submitted = view.submission && view.submission.status !== 'in_progress'
  const graded = view.submission?.status === 'graded'
  const closed = view.status !== 'published' || Boolean(view.endAt && Date.parse(view.endAt) <= Date.now())
  const upcoming = Boolean(view.startAt && Date.parse(view.startAt) > Date.now())
  // Past the on-time line the work stays open until the teacher closes it;
  // a (re)submission from now on is classified late on the results page.
  const pastDue = Boolean(view.dueAt && Date.parse(view.dueAt) < Date.now())
  const timing = view.timing
  const draftChanged = draft.text !== saved.text || draft.link !== saved.link || draft.files !== saved.files

  function act(action: () => Promise<{ error?: string } | void>, success: string) {
    startTransition(async () => {
      const result = await action()
      if (result?.error) toast.error(result.error)
      else {
        toast.success(success)
        if (!localOnly) router.refresh()
      }
    })
  }

  async function persist(response: FileAssignmentResponse) {
    const result = onSave ? await onSave(response) : await saveAnswer(view.submission!.answerId, serializeFileAssignmentResponse(response))
    if (result?.error) return result.error
    setSaved(response)
    return null
  }

  function saveFiles(files: SubmittedFile[]) {
    setDraft(current => ({ ...current, files }))
    setError(null)
    startTransition(async () => {
      try {
        setError(await persist({ ...saved, files }))
      } catch {
        setError('บันทึกไฟล์ไม่สำเร็จ กรุณาลองบันทึกฉบับร่างอีกครั้ง')
      }
    })
  }

  function saveDraft(send: boolean) {
    if (!view.submission || pending || attachmentBusy || closed || upcoming) return
    const link = draft.link.trim() ? normalizeFileAssignmentLink(draft.link) : ''
    if (link === null) {
      setError('กรุณาใส่ลิงก์ที่ขึ้นต้นด้วย https:// หรือ http:// ให้ครบถ้วน')
      return
    }
    const response = { ...draft, text: draft.text.trim(), link }
    const validationError = send ? fileAssignmentSubmitError(response) : null
    setError(validationError)
    if (validationError) return
    if (send && groupError) { setError(groupError); return }
    const submissionId = view.submission.id
    startTransition(async () => {
      try {
        if (draftChanged) {
          const saveError = await persist(response)
          if (saveError) { setError(saveError); return }
          setDraft(response)
        }
        if (!send) { toast.success('บันทึกฉบับร่างแล้ว'); return }
        const result = onSubmit ? await onSubmit(view.groupWork ? groupSelection : undefined)
          : await submitFileAssignment(view.id, submissionId, view.groupWork ? groupSelection : undefined)
        if (result?.error) { setError(result.error); return }
        toast.success(pastDue ? 'ส่งงานแล้ว (ส่งช้า) รอครูตรวจ' : 'ส่งงานแล้ว รอครูตรวจ')
        if (!localOnly) router.refresh()
      } catch {
        setError(send ? 'ส่งงานไม่สำเร็จ กรุณาลองอีกครั้ง' : 'บันทึกฉบับร่างไม่สำเร็จ กรุณาลองอีกครั้ง')
      }
    })
  }

  return <div className="flex min-w-0 flex-col gap-3">
    {confirmation}
    <Link href={`/classrooms/${view.classroomId}?tab=assignments`} className="text-sm text-muted-foreground">← กลับห้องเรียน</Link>
    <Card padding="md"><div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><p className="flex items-center gap-1.5 text-xs font-medium text-primary"><FileUp className="size-4" />งานอัปโหลดไฟล์</p>
        <h1 className="mt-1 text-xl font-bold">{view.title}</h1></div>
      <p className="text-sm font-medium">{graded ? `${view.submission!.score ?? 0} / ${view.maxScore}` : `${view.maxScore} คะแนน`}</p>
    </div>
      {(view.dueAt || view.endAt) && <p className="mt-2 text-xs text-muted-foreground" data-file-assignment-deadline>
        {view.dueAt && <>กำหนดส่ง <span className="font-medium text-foreground">{dateTime.format(new Date(view.dueAt))}</span></>}
        {view.dueAt && view.endAt && ' · '}
        {view.endAt && <>ปิดรับ {dateTime.format(new Date(view.endAt))}</>}
        {pastDue && !closed && !view.submission && <span className="font-medium text-[color-mix(in_oklab,var(--warning)_60%,var(--foreground))]"> · เลยกำหนดแล้ว ยังส่งได้แต่นับว่าส่งช้า</span>}
      </p>}
      {view.groupWork && <p className="mt-2 text-xs text-primary">งานกลุ่ม {view.groupWork.min}–{view.groupWork.max} คน รวมผู้ส่ง · สมาชิกทุกคนได้คะแนนเท่ากัน</p>}
      <div className="mt-3"><RichText text={view.instructions} blocks /></div>
      {view.attachments.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{view.attachments.map(url => <InstructionAttachment key={url} url={url} localOnly={localOnly} />)}</div>}
    </Card>
    <Card padding="md"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">งานของคุณ</h2>
      <div className="flex items-center gap-1.5">
        {submitted && timing?.status === 'late' && <Badge variant="statusWarning" data-file-assignment-timing="late">{timing.band.label}</Badge>}
        {submitted && timing?.status === 'on_time' && <Badge variant="statusSuccess" data-file-assignment-timing="on_time">ส่งตรงเวลา</Badge>}
        <p role="status" className="text-sm text-muted-foreground">{graded ? 'ครูตรวจแล้ว' : submitted ? 'ส่งแล้ว · รอครูตรวจ' : pending ? 'กำลังบันทึก…' : 'ยังไม่ได้ส่ง'}</p>
      </div></div>
      {!view.submission ? <Button disabled={pending || closed || upcoming} onClick={() => act(onStart ?? (() => startFileAssignment(view.id)), 'เริ่มทำงานได้แล้ว')}>เริ่มทำงาน</Button>
        : submitted ? <div className="flex flex-col gap-3">
          {!!view.groupMembers?.length && <p className="text-sm">สมาชิกกลุ่ม: {view.groupMembers.join(', ')}</p>}
          <FileAssignmentTextAndLink response={saved} />
          {saved.files.length > 0 && <ul aria-label="ไฟล์ที่แนบ" className="flex flex-wrap gap-2">{saved.files.map(file => <li key={file.url} className="min-w-0"><Button variant="outline" className="max-w-full" render={<a href={file.url} target="_blank" rel="noopener noreferrer" />}><Paperclip data-icon="inline-start" /><span className="max-w-56 truncate">{file.name}</span></Button></li>)}</ul>}
          {view.submission.submittedAt && <p className="text-xs text-muted-foreground">ส่งเมื่อ {dateTime.format(new Date(view.submission.submittedAt))}</p>}
          {view.withdrawalError ? <p className="text-xs text-muted-foreground">{view.withdrawalError}</p> : <Button variant="outline" className="min-h-11 self-start" disabled={pending} onClick={async () => {
            if (await confirm({
              title: 'แก้ไขงานแล้วส่งใหม่?',
              description: `คำตอบเดิมยังอยู่ครบ แก้แล้วต้องกด "ส่งงาน" อีกครั้ง ถ้ายังไม่กด ครูจะเห็นว่ายังไม่ได้ส่ง ระบบนับเวลาส่งจากครั้งล่าสุด${pastDue ? ' ตอนนี้เลยกำหนดส่งแล้ว งานที่ส่งใหม่จะนับว่าส่งช้า' : view.dueAt ? ' ถ้าส่งใหม่หลังกำหนดส่งจะนับว่าส่งช้า' : ''}`,
              confirmLabel: 'แก้ไขงาน',
            })) {
              act(onWithdraw ?? (() => withdrawFileAssignment(view.id, view.submission!.id)), 'เปิดให้แก้ไขแล้ว อย่าลืมกดส่งงานอีกครั้ง')
            }
          }}>แก้ไขและส่งใหม่</Button>}
        </div> : <form onSubmit={event => { event.preventDefault(); saveDraft(true) }}>
          <fieldset disabled={pending || closed || upcoming} className="flex min-w-0 flex-col gap-3">
            <p className="text-sm text-muted-foreground">เลือกส่งอย่างน้อยหนึ่งแบบ ครูให้คะแนนรวมทั้งงาน</p>
            {view.groupWork && <ExerciseGroupPicker context={view.groupWork} value={groupSelection} onChange={selection => { setGroupSelection(selection); setError(null) }} />}
            <Field className="gap-1.5">
              <FieldLabel htmlFor="file-assignment-response-text">ข้อความคำตอบ</FieldLabel>
              <Textarea id="file-assignment-response-text" rows={3} maxLength={MAX_FILE_ASSIGNMENT_TEXT_LENGTH} value={draft.text}
                placeholder="พิมพ์คำตอบที่นี่" onChange={event => {
                  const text = event.target.value
                  setDraft(current => ({ ...current, text }))
                  setError(null)
                }} />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="file-assignment-response-link">ลิงก์ผลงาน</FieldLabel>
              <Input id="file-assignment-response-link" className="min-h-11" inputMode="url" autoCapitalize="none" spellCheck={false}
                maxLength={MAX_FILE_ASSIGNMENT_LINK_LENGTH} placeholder="https://…" value={draft.link} onChange={event => {
                  const link = event.target.value
                  setDraft(current => ({ ...current, link }))
                  setError(null)
                }} />
            </Field>
            <FileSubmissionUpload submissionAnswerId={view.submission.answerId} value={draft.files} onChange={saveFiles}
              localOnly={localOnly} separateImagePicker onBusyChange={setAttachmentBusy} />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {pastDue && <p className="text-sm font-medium text-[color-mix(in_oklab,var(--warning)_60%,var(--foreground))]">เลยกำหนดส่งแล้ว งานที่ส่งตอนนี้จะนับว่าส่งช้า</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="min-h-11" disabled={attachmentBusy || !hasFileAssignmentResponse(draft)}>{pastDue ? 'ส่งงาน (ส่งช้า)' : 'ส่งงาน'}</Button>
              <Button type="button" variant="outline" className="min-h-11" disabled={attachmentBusy || !draftChanged} onClick={() => saveDraft(false)}>บันทึกฉบับร่าง</Button>
            </div>
          </fieldset>
        </form>}
      {closed && !submitted && <p className="mt-2 text-sm text-muted-foreground">งานนี้ปิดรับแล้ว</p>}
      {upcoming && <p className="mt-2 text-sm text-muted-foreground">ยังไม่ถึงเวลาเปิดรับงาน</p>}
    </Card>
  </div>
}
