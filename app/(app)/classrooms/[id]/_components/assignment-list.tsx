'use client'

import { useState } from 'react'
import { CheckCircle2, CircleAlert, Folder, SlidersHorizontal } from 'lucide-react'
import { TYPE_CFG } from '@/lib/assignment-display'
import { cn } from '@/lib/utils'
import { assignmentSizeLabel } from '@/lib/assignment-size-label'
import { formatPassingThreshold } from '@/lib/grading'
import { formatThaiDateTime } from '@/lib/thai-time'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { groupPreset } from '../../_components/group-colors'
import type { AssignmentCategory } from '@/lib/assignment-categories'
import { isCompleted, type StudentAssignmentRow } from './assignment-status'
import { studentAssignmentCardState } from './student-assignment-card-state'
import { orderStudentClassroomWork } from '@/lib/student-classroom-work'
import { formatStudentDeadline, studentDeadline, studentWorkSeverity, STUDENT_WORK_STATUS_DESCRIPTION } from '@/lib/student-work-status'
import { SEVERITY_DOT } from '@/lib/calendar-display'
import { WorkStatusLegend } from '@/components/student/work-status-legend'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export type { StudentAssignmentRow }
type StatusFilterKey = 'all' | 'pending' | 'done'
type TypeFilterKey = 'all' | 'exercise' | 'exam' | 'file'
const TYPE_OPTIONS = [
  { value: 'all', label: 'ทุกประเภท' }, { value: 'exercise', label: 'แบบฝึกหัด' }, { value: 'exam', label: 'ข้อสอบ' }, { value: 'file', label: 'งานอัปโหลดไฟล์' },
] as const

/** Every card names the actual day and time, not only how urgent it is. */
function dueInfo(deadline: string | null, now: number) {
  if (!deadline) return { label: 'ไม่กำหนดส่ง', variant: 'outline' as const }
  const diff = Date.parse(deadline) - now
  const when = formatStudentDeadline(deadline)
  if (diff < 0) return { label: `เลยกำหนด · ${when}`, variant: 'statusDestructive' as const }
  if (diff < 86400000) return { label: `เหลือ ${Math.max(1, Math.ceil(diff / 3600000))} ชม. · ${when}`, variant: 'statusWarning' as const }
  return { label: `ส่ง ${when}`, variant: studentWorkSeverity(deadline, false, now) === 'soon' ? 'statusWarning' as const : 'outline' as const }
}

export function AssignmentList({ assignments, categories, assignmentHrefs, initialNow, now: sharedNow }: {
  assignments: StudentAssignmentRow[]
  categories: AssignmentCategory[]
  classroomDescription?: string | null
  /** Synthetic local previews can route to a read-only fixture detail. */
  assignmentHrefs?: Record<string, string>
  initialNow?: string
  now?: number
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilterKey>('all')
  const now = sharedNow ?? (initialNow ? Date.parse(initialNow) : Date.now())
  const pending = assignments.filter(a => !isCompleted(a))
  const done = assignments.filter(isCompleted)
  const statusFilters = [
    { key: 'all', label: 'ทั้งหมด', count: assignments.length },
    { key: 'pending', label: 'ต้องทำ', count: pending.length },
    { key: 'done', label: 'ส่งแล้ว', count: done.length },
  ] as const
  const byStatus = statusFilter === 'pending' ? pending : statusFilter === 'done' ? done : assignments
  const counts = { all: byStatus.length, exercise: byStatus.filter(a => !a.file_submission && a.type === 'exercise').length, exam: byStatus.filter(a => a.type === 'exam').length, file: byStatus.filter(a => a.file_submission).length }
  const visible = typeFilter === 'all' ? byStatus : byStatus.filter(a => (a.file_submission ? 'file' : a.type) === typeFilter)
  const sections = orderStudentClassroomWork(visible, assignments, categories)

  return (
    <div className="@container flex min-w-0 flex-col gap-3" data-student-assignment-list>
      <div className="flex flex-wrap items-center gap-2" data-assignment-toolbar>
        <ToggleGroup value={[statusFilter]} onValueChange={values => {
          const next = values.at(-1)
          if (next === 'all' || next === 'pending' || next === 'done') setStatusFilter(next)
        }} aria-label="กรองสถานะงาน" variant="primary" size="sm" spacing={0} className="max-w-full rounded-lg bg-muted/50 p-[2px]">
          {statusFilters.map(filter => (
            <ToggleGroupItem key={filter.key} value={filter.key}>
              {filter.label}<span className="tabular-nums">{filter.count}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Select value={typeFilter} onValueChange={value => {
          if (value === 'all' || value === 'exercise' || value === 'exam' || value === 'file') setTypeFilter(value)
        }}>
          <SelectTrigger size="sm" aria-label="กรองประเภทงาน" className="min-w-[9rem] @min-[34rem]:ml-auto">
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            <SelectValue>{value => TYPE_OPTIONS.find(option => option.value === value)?.label ?? 'ทุกประเภท'}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            <SelectGroup>
              {TYPE_OPTIONS.map(option => <SelectItem key={option.value} value={option.value}>{option.label}<span className="ml-auto tabular-nums">{counts[option.value]}</span></SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{visible.length} งาน</p>
        <WorkStatusLegend compact />
      </div>
      {visible.length === 0 ? (
        <Card edge="dashed" padding="md" className="text-center text-sm text-muted-foreground">
          {statusFilter === 'pending' && typeFilter === 'all' ? 'ทำครบทุกงานแล้ว ไม่มีงานค้าง' : statusFilter === 'done' && typeFilter === 'all' ? 'ยังไม่มีงานที่ส่งแล้ว' : 'ไม่มีงานตรงกับตัวกรองที่เลือก'}
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {sections.map(section => {
            const preset = section.category ? groupPreset(section.category.color) : null
            return (
              <section key={section.category?.id ?? 'uncategorized'} className="flex min-w-0 flex-col gap-2" data-assignment-group={section.category?.id ?? 'uncategorized'}>
                {categories.length > 0 && (
                  <div className={cn('flex min-w-0 items-center gap-2 rounded-lg px-3 py-2', preset?.surface ?? 'bg-muted')}>
                    <Folder className={cn('size-4 shrink-0', preset?.text ?? 'text-muted-foreground')} aria-hidden="true" />
                    <h3 className={cn('min-w-0 break-words text-sm font-bold', preset?.text)}>{section.category?.name ?? 'งานอื่น ๆ'}</h3>
                    <span className="ml-auto shrink-0 text-xs font-medium text-foreground/75">{section.assignments.length} งาน</span>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2 @min-[30rem]:grid-cols-2">
                  {section.assignments.map(a => <StudentAssignmentCard key={a.id} assignment={a} now={now} href={assignmentHrefs?.[a.id]} />)}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function StudentAssignmentCard({ assignment: a, now, href }: { assignment: StudentAssignmentRow; now: number; href?: string }) {
  const state = studentAssignmentCardState(a, now)
  const completed = isCompleted(a)
  const deadline = studentDeadline(a)
  // After the on-time line, work stays open until end_at (late) or forever.
  const closesLater = Boolean(a.due_at && (!a.end_at || Date.parse(a.end_at) > Date.parse(a.due_at)))
  const severity = studentWorkSeverity(deadline, completed, now)
  const due = dueInfo(deadline, now)
  const type = TYPE_CFG[a.file_submission ? 'file' : a.type] ?? TYPE_CFG.exam
  const passingThreshold = formatPassingThreshold(a.passing_type, a.passing_value)
  const sizeLabel = a.file_submission ? 'ส่งคำตอบไม่เกิน 10 ไฟล์' : assignmentSizeLabel(a)
  const compactSize = a.completion_rule === 'streak' && a.streak_target
    ? `ถูกติดกัน ${a.streak_target} ข้อ`
    : a.random_question_count ? `สุ่ม ${a.random_question_count} ข้อ` : sizeLabel
  const attemptLabel = a.file_submission ? (state.allowsResubmission ? 'ส่งใหม่ได้ไม่จำกัด' : null)
    : a.max_attempts != null ? `${a.attempts_used}/${a.max_attempts} ครั้ง` : null
  const retryLabel = state.canRetry
    ? `${a.retry_scope === 'wrong_only' ? 'แก้ข้อที่ยังไม่เต็ม' : 'ทำซ้ำได้'}${state.remaining != null ? ` · เหลือ ${state.remaining} ครั้ง` : ''}`
    : state.canResubmit ? 'แก้ไขและส่งใหม่ได้จนกว่าครูตรวจ' : null
  const shortStatus = state.statusLabel.replace('ยังไม่ผ่านเกณฑ์', 'ยังไม่ผ่าน').replace('ผ่านเงื่อนไขแล้ว', 'ผ่านแล้ว')
  const details = [
    type.label, sizeLabel,
    a.duration_minutes != null ? `${a.duration_minutes} นาที` : null,
    passingThreshold ? `เกณฑ์ผ่าน ${passingThreshold}` : null,
    attemptLabel,
    !completed ? deadline ? `กำหนดส่ง ${formatThaiDateTime(deadline)}` : 'ไม่มีกำหนดส่ง' : null,
    !completed && closesLater ? a.end_at ? `ส่งช้าได้ถึง ${formatThaiDateTime(a.end_at)}` : 'หลังกำหนดยังส่งได้ แต่นับว่าส่งช้า' : null,
    state.statusLabel,
    state.score ? `${a.has_in_progress ? 'คะแนนเดิม' : 'คะแนน'} ${state.score.total}/${state.score.max}` : null,
    state.pendingReview && a.has_in_progress ? 'คะแนนเดิมรอตรวจ' : null,
    retryLabel,
  ].filter(Boolean).join(' · ')

  return (
    <Tooltip>
      {/* Enter through a document GET so a stale/pending client router cannot
          strand the student on the classroom. Starting still requires POST. */}
      <TooltipTrigger render={<a href={href ?? state.href} />} aria-label={`${state.actionLabel}: ${a.title} · ${details} · ${STUDENT_WORK_STATUS_DESCRIPTION[severity]}`} className="group block h-full min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" data-student-assignment-card data-assignment-id={a.id} data-work-status={severity}>
        <Card radius="md" interactive className={cn('relative flex h-full min-w-0 flex-col gap-1 overflow-hidden px-3 py-2 [&_.text-muted-foreground]:text-foreground/75', completed ? 'bg-[color-mix(in_oklab,var(--success)_10%,var(--card))]' : type.bg, completed ? 'border-success/35 shadow-[0_0_0_1px_color-mix(in_oklab,var(--success)_12%,transparent),0_3px_14px_color-mix(in_oklab,var(--success)_10%,transparent)] group-hover:border-success/60' : 'group-hover:border-primary/30')}>
          <div className="flex min-w-0 items-start gap-2">
            <p className="h-[2.75em] min-w-0 flex-1 line-clamp-2 break-words text-sm font-semibold leading-snug" title={a.title}>{a.title}</p>
            {severity === 'overdue' ? (
              <Badge variant="statusDestructive" className="size-7 rounded-full border-2 bg-destructive p-0 text-background motion-safe:animate-pulse motion-reduce:animate-none [&>svg]:size-5!" aria-hidden="true" data-work-deadline-alert={severity}>
                <CircleAlert strokeWidth={2.5} />
              </Badge>
            ) : completed ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[color-mix(in_oklab,var(--success)_60%,var(--foreground))]" aria-hidden="true" data-work-completed /> : <span className={cn('mt-1 size-2.5 shrink-0 rounded-full', SEVERITY_DOT[severity])} aria-hidden="true" data-work-status-dot={severity} />}
          </div>
          <div className="flex h-5 min-w-0 items-center gap-1.5 text-xs text-foreground/75">
            <Badge variant={type.variant}>{type.label}</Badge>
            <span className="min-w-0 truncate" title={sizeLabel}>{compactSize}</span>
            {a.duration_minutes != null ? <span className="ml-auto shrink-0">{a.duration_minutes} นาที</span>
              : attemptLabel && <span className="ml-auto shrink-0">{attemptLabel}</span>}
          </div>
          <div className="flex h-5 min-w-0 items-center gap-1.5 text-xs">
            {completed ? <Badge variant="statusSuccess">ส่งแล้ว</Badge>
              : <Badge variant={due.variant} title={deadline ? formatThaiDateTime(deadline) : undefined}>{due.label}</Badge>}
            {state.pendingReview
              ? <Badge variant="statusWarning">{a.has_in_progress ? 'คะแนนเดิมรอตรวจ' : 'รอตรวจ'}</Badge>
              : !completed && shortStatus && <span className="min-w-0 truncate font-medium" title={state.statusLabel}>{shortStatus}</span>}
            {state.score && <span className="shrink-0 font-semibold">{a.has_in_progress ? 'เดิม ' : ''}{state.score.total}/{state.score.max}</span>}
            {retryLabel ? <span className="min-w-0 truncate text-foreground/75" title={retryLabel}>{state.canResubmit ? 'แก้ไขส่งใหม่ได้' : a.retry_scope === 'wrong_only' ? 'แก้ข้อเดิม' : 'ทำซ้ำได้'}{!state.canResubmit && state.remaining != null ? ` อีก ${state.remaining} ครั้ง` : ''}</span>
              : !completed && !shortStatus && passingThreshold && <span className="min-w-0 truncate text-foreground/75">เกณฑ์ {passingThreshold}</span>}
          </div>
        </Card>
      </TooltipTrigger>
      <TooltipContent role="tooltip" className="block max-w-xs space-y-1">
        <p className="font-semibold">{a.title}</p>
        <p>{details}</p>
        <p className="flex items-center gap-1.5"><span className={cn('size-1.5 shrink-0 rounded-full', SEVERITY_DOT[severity])} aria-hidden="true" />{STUDENT_WORK_STATUS_DESCRIPTION[severity]}</p>
      </TooltipContent>
    </Tooltip>
  )
}
