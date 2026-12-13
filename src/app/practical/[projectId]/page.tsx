'use client'
import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  Users,
  MessageSquare,
  FolderOpen,
  Upload,
  Sparkles,
  Award,
  Plus,
  Send,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  ExternalLink,
  AlertCircle,
  BookOpen,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Modal } from '@/components/ui/Modal'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/StateDisplay'
import { DualEvaluationDisplay } from '@/components/project/DualEvaluationDisplay'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'
import { uploadCommunityFile, checkUploadSize } from '@/lib/utils/communityUpload'
import { cn } from '@/lib/utils/cn'

interface TeamSummary {
  id: string
  slug: string
  name: string
  emoji?: string
  slots: number
  maxSlots: number
  goal?: string
  level?: string
  isMyTeam?: boolean
  members?: Array<{
    userId: string
    name: string
    fullName?: string | null
    role: string
    domain: string
    avatar?: string
    avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  }>
  submissionsCount?: number
}

interface TeamWorkspace {
  id: string
  dbId: string
  name: string
  goal?: string
  slots: number
  maxSlots: number
  isMyTeam: boolean
  members: Array<{
    userId: string
    name: string
    fullName?: string | null
    role: string
    domain: string
    avatar?: string
    avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
    online?: boolean
  }>
  messages: Array<{
    id: string
    author: string
    text: string
    time: string
    isMe: boolean
  }>
  files: Array<{
    id: string
    name: string
    size?: string
    uploadedBy: string
    time: string
    type?: string
    url?: string | null
  }>
}

interface SoloSubmission {
  id: string
  fileName: string
  fileUrl?: string | null
  notes?: string | null
  status?: string
  createdAt: string
}

interface ProjectDetail {
  id: string
  slug: string
  title: string
  description: string
  type: 'TEAM' | 'SOLO' | string
  maxTeams: number
  maxSlots: number
  domain: string
  level: string
  doctor?: string | null
  completionTime?: string | null
  courseName?: string | null
  courseCode?: string | null
  phases?: Array<{ title?: string; name?: string; description?: string; duration?: string }> | null
}

interface AiPlan {
  executiveSummaryAr?: string
  executiveSummaryEn?: string
  architectureOverview?: string
  phases?: Array<{
    phaseNumber: number
    phaseName: string
    duration: string
    tasks: Array<{
      id: string
      title: string
      description: string
      track?: string
      priority?: string
      suggestedAssignee?: string
      practicalImpact?: string
    }>
  }>
  riskMitigation?: Array<{ risk: string; mitigation: string }>
}

export default function PracticalProjectWorkspacePage() {
  const params = useParams<{ projectId: string }>()
  const projectId = params?.projectId || ''
  const { user, isLoading: authLoading } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'
  const BackArrow = isAr ? ArrowRight : ArrowLeft

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [project, setProject] = useState<ProjectDetail | null>(null)
  const [teams, setTeams] = useState<TeamSummary[]>([])
  const [myTeamSummary, setMyTeamSummary] = useState<TeamSummary | null>(null)
  const [mySubmissions, setMySubmissions] = useState<SoloSubmission[]>([])
  const [workspace, setWorkspace] = useState<TeamWorkspace | null>(null)

  const [tab, setTab] = useState<'overview' | 'workspace' | 'submit' | 'assistant' | 'evaluations'>('overview')

  // Create team modal
  const [createOpen, setCreateOpen] = useState(false)
  const [teamName, setTeamName] = useState('')
  const [teamGoal, setTeamGoal] = useState('')
  const [creatingTeam, setCreatingTeam] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')

  // Join team modal
  const [joiningTeam, setJoiningTeam] = useState<TeamSummary | null>(null)
  // One-team view: a student without a team sees ONE team (random open team, or the AI's pick)
  const [aiPickedTeamId, setAiPickedTeamId] = useState<string | null>(null)
  const [aiNote, setAiNote] = useState('')
  const [aiSearching, setAiSearching] = useState(false)
  const [randomSeed] = useState(() => Math.random())
  const randomOpenTeam = useMemo(() => {
    const open = teams.filter((t) => !t.isMyTeam && t.slots > 0)
    if (open.length === 0) return null
    return open[Math.floor(randomSeed * open.length)]
  }, [teams, randomSeed])
  const visibleTeams: TeamSummary[] = myTeamSummary
    ? teams
    : (() => {
        const picked = aiPickedTeamId ? teams.find((t) => t.id === aiPickedTeamId) : null
        const single = picked || randomOpenTeam
        return single ? [single] : []
      })()

  const searchTeamWithAi = async () => {
    setAiSearching(true)
    setAiNote('')
    try {
      const res = await fetch('/api/ai/match-team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ projectId: project?.id }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setAiNote(json.error || (isAr ? 'تعذر البحث بالذكاء الاصطناعي.' : 'AI search unavailable.'))
        return
      }
      const top = json.topRecommendation
      if (!top) {
        setAiNote(json.overallAdvice || (isAr ? 'لا يوجد فريق مناسب حالياً.' : 'No suitable team right now.'))
        return
      }
      setAiPickedTeamId(top.teamId)
      setAiNote(top.synergyAnalysis || '')
    } catch {
      setAiNote(isAr ? 'تعذر الاتصال بخدمة البحث.' : 'Network error.')
    } finally {
      setAiSearching(false)
    }
  }
  const [joinRole, setJoinRole] = useState('Software / Business Analyst')
  const [joinDomain, setJoinDomain] = useState('Cross-Disciplinary')
  const [joiningBusy, setJoiningBusy] = useState(false)

  // Chat & File form inside workspace
  const [chatText, setChatText] = useState('')
  const [sendingChat, setSendingChat] = useState(false)
  const [fileTitle, setFileTitle] = useState('')
  const [fileLink, setFileLink] = useState('')
  const [uploadingFile, setUploadingFile] = useState(false)

  // Solo submission form
  const [soloFileName, setSoloFileName] = useState('')
  const [soloUrl, setSoloUrl] = useState('')
  const [soloNotes, setSoloNotes] = useState('')
  const [submittingSolo, setSubmittingSolo] = useState(false)

  // AI assistant
  const [aiPlan, setAiPlan] = useState<AiPlan | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')

  const loadWorkspace = async (teamIdOrSlug: string) => {
    try {
      const res = await fetch(`/api/teams/${teamIdOrSlug}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (res.ok) {
        setWorkspace(await res.json())
      }
    } catch {
      // ignore
    }
  }

  const loadProject = async () => {
    if (!projectId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setError(d.error || (isAr ? 'تعذر تحميل مساحة المشروع.' : 'Failed to load project.'))
        return
      }
      const data = await res.json()
      setProject(data.project)
      setTeams(Array.isArray(data.teams) ? data.teams : [])
      setMyTeamSummary(data.myTeam || null)
      setMySubmissions(Array.isArray(data.mySubmissions) ? data.mySubmissions : [])

      if (data.myTeam) {
        await loadWorkspace(data.myTeam.slug || data.myTeam.id)
      } else {
        setWorkspace(null)
      }
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user && projectId) {
      loadProject()
    }
  }, [authLoading, user, projectId])

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!teamName.trim() || !project) return
    setCreatingTeam(true)
    setActionError('')
    try {
      const res = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: teamName.trim(),
          goal: teamGoal.trim(),
          projectId: project.id,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setActionError(json.error || (isAr ? 'تعذر إنشاء الفريق.' : 'Failed to create team.'))
        return
      }
      setCreateOpen(false)
      setTeamName('')
      setTeamGoal('')
      setActionSuccess(isAr ? 'تم إنشاء الفريق بنجاح!' : 'Team created!')
      await loadProject()
      setTab('workspace')
    } finally {
      setCreatingTeam(false)
    }
  }

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!joiningTeam) return
    setJoiningBusy(true)
    setActionError('')
    try {
      const res = await fetch('/api/teams/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          teamId: joiningTeam.id,
          role: joinRole,
          domain: joinDomain,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setActionError(json.error || (isAr ? 'تعذر الانضمام للفريق.' : 'Could not join team.'))
        return
      }
      setJoiningTeam(null)
      setActionSuccess(isAr ? 'تم الانضمام للفريق بنجاح!' : 'Joined team!')
      await loadProject()
      setTab('workspace')
    } finally {
      setJoiningBusy(false)
    }
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!workspace || !chatText.trim()) return
    setSendingChat(true)
    setActionError('')
    try {
      const res = await fetch(`/api/teams/${workspace.dbId || workspace.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'message', text: chatText.trim() }),
      })
      if (res.ok) {
        setChatText('')
        await loadWorkspace(workspace.id)
      } else {
        const j = await res.json().catch(() => ({}))
        setActionError(j.error || (isAr ? 'تعذر إرسال الرسالة.' : 'Message failed.'))
      }
    } finally {
      setSendingChat(false)
    }
  }

  const attachTeamFile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!workspace || !fileTitle.trim()) return
    setUploadingFile(true)
    setActionError('')
    try {
      const res = await fetch(`/api/teams/${workspace.dbId || workspace.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'file',
          fileName: fileTitle.trim(),
          fileUrl: fileLink.trim() || undefined,
          fileType: 'link',
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setActionError(json.error || (isAr ? 'تعذر إضافة الملف.' : 'File upload failed.'))
        return
      }
      setFileTitle('')
      setFileLink('')
      await loadWorkspace(workspace.id)
    } finally {
      setUploadingFile(false)
    }
  }

  const handleTeamFileUploadInput = async (file: File) => {
    if (!workspace) return
    const sizeErr = checkUploadSize(file, 'file')
    if (sizeErr) {
      setActionError(sizeErr)
      return
    }
    setUploadingFile(true)
    setActionError('')
    try {
      const url = await uploadCommunityFile(file, 'file')
      const res = await fetch(`/api/teams/${workspace.dbId || workspace.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'file',
          fileName: file.name,
          fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          fileType: file.name.split('.').pop() || 'file',
          fileUrl: url,
        }),
      })
      if (res.ok) {
        await loadWorkspace(workspace.id)
      } else {
        const j = await res.json().catch(() => ({}))
        setActionError(j.error || (isAr ? 'تعذر حفظ الملف المرفوع.' : 'Failed to save file.'))
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : isAr ? 'تعذر رفع الملف.' : 'Upload failed.')
    } finally {
      setUploadingFile(false)
    }
  }

  const handleSoloSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!project || !soloFileName.trim()) {
      setActionError(isAr ? 'يرجى إدخال اسم التسليم.' : 'Enter deliverable title/filename.')
      return
    }
    setSubmittingSolo(true)
    setActionError('')
    setActionSuccess('')
    try {
      const res = await fetch(`/api/projects/${project.id}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fileName: soloFileName.trim(),
          fileUrl: soloUrl.trim() || null,
          notes: soloNotes.trim() || null,
          fileType: 'pdf',
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setActionError(json.error || (isAr ? 'تعذر إرسال التسليم.' : 'Submission failed.'))
        return
      }
      setSoloFileName('')
      setSoloUrl('')
      setSoloNotes('')
      setActionSuccess(isAr ? 'تم إرسال تسليمك الفردي بنجاح!' : 'Solo submission saved!')
      await loadProject()
    } finally {
      setSubmittingSolo(false)
    }
  }

  const generateAiPlan = async () => {
    if (!project) return
    setAiLoading(true)
    setAiError('')
    try {
      const res = await fetch('/api/ai/project-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          projectTitle: project.title,
          teamName: workspace?.name || myTeamSummary?.name || 'Sanad Team',
          domain: project.domain,
          goal: project.description,
          teamMembers: workspace?.members?.map((m) => ({
            name: m.fullName || m.name,
            role: m.role,
            domain: m.domain,
          })),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setAiError(json.error || (isAr ? 'تعذر إنشاء خطة المشروع.' : 'Failed to generate plan.'))
        return
      }
      setAiPlan(json)
    } catch {
      setAiError(isAr ? 'تعذر الاتصال بخدمة المساعد الذكي.' : 'Network error.')
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Link
            href="/practical"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-sanad-navy hover:text-sanad-blue transition-colors"
          >
            <BackArrow size={16} />
            <span>{isAr ? 'العودة إلى قائمة المشروعات' : 'Back to Practical Projects'}</span>
          </Link>

          {loading ? (
            <LoadingState label={isAr ? 'جارٍ فتح مساحة المشروع...' : 'Opening project workspace...'} />
          ) : error || !project ? (
            <ErrorState description={error || 'Project unavailable'} onRetry={loadProject} />
          ) : (
            <>
              {/* Project Editorial Header */}
              <Card variant="outlined" padding="lg">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <Badge variant={project.type === 'TEAM' ? 'blue' : 'orange'}>
                        {project.type === 'TEAM'
                          ? isAr
                            ? 'مشروع جماعي'
                            : 'Team Project'
                          : isAr
                            ? 'مشروع فردي'
                            : 'Solo Project'}
                      </Badge>
                      {project.courseCode && (
                        <Badge variant="navy">
                          <span dir="ltr" className="font-mono font-bold">{project.courseCode}</span>
                        </Badge>
                      )}
                      {project.courseName && (
                        <Badge variant="silver">
                          <BookOpen size={12} />
                          <span>{project.courseName}</span>
                        </Badge>
                      )}
                    </div>
                    <h1 className="heading-page break-words">
                      {project.title}
                    </h1>
                  </div>

                  {project.type === 'TEAM' && (
                    <div className="shrink-0">
                      {myTeamSummary ? (
                        <Link href={`/practical/team/${myTeamSummary.slug || myTeamSummary.id}/submit`}>
                          <Button variant="accent" size="md">
                            <Upload size={16} />
                            <span>{isAr ? 'تسليم عمل الفريق النهائي' : 'Submit Team Deliverables'}</span>
                          </Button>
                        </Link>
                      ) : (
                        <Button variant="accent" size="md" onClick={() => setCreateOpen(true)}>
                          <Plus size={16} />
                          <span>{isAr ? 'إنشاء فريق جديد' : 'Create New Team'}</span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </Card>

              {actionError && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-center gap-2">
                  <AlertCircle size={17} className="shrink-0 text-rose-600" />
                  <span>{actionError}</span>
                </div>
              )}
              {actionSuccess && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* Workspace Navigation Tabs */}
              <Tabs
                value={tab}
                onChange={setTab}
                options={[
                  {
                    key: 'overview',
                    label: project.type === 'TEAM'
                      ? isAr
                        ? 'الفرق والتفاصيل'
                        : 'Teams & Details'
                      : isAr
                        ? 'تفاصيل المشروع'
                        : 'Project Details',
                    icon: <Users size={15} />,
                  },
                  ...(project.type === 'TEAM'
                    ? [
                        {
                          key: 'workspace' as const,
                          label: isAr ? 'مساحة الفريق' : 'Team Workspace',
                          icon: <MessageSquare size={15} />,
                        },
                      ]
                    : [
                        {
                          key: 'submit' as const,
                          label: isAr ? 'رفع التسليم الفردي' : 'Solo Submission',
                          icon: <Upload size={15} />,
                        },
                      ]),
                  {
                    key: 'assistant',
                    label: isAr ? 'المساعد الذكي' : 'AI Plan Assistant',
                    icon: <Sparkles size={15} />,
                  },
                  {
                    key: 'evaluations',
                    label: isAr ? 'التقييمات' : 'Evaluations',
                    icon: <Award size={15} />,
                  },
                ]}
              />

              {/* TAB 1: Overview & Teams */}
              {tab === 'overview' && (
                <div className="space-y-6">
                  {project.description && (
                    <Card padding="lg">
                      <h2 className="font-kufi text-lg font-bold text-sanad-navy mb-3">
                        {isAr ? 'تفاصيل الحالة العملية ومتطلباتها' : 'Practical Case Details & Requirements'}
                      </h2>
                      <div className="text-xs sm:text-sm text-text-body leading-relaxed space-y-2">
                        {(project.description || '')
                          .replace(/\*\*/g, '')
                          .split(/\s(?=\d{1,2}\.\s)/)
                          .map((line, i) => (
                            <p key={i} className="m-0">
                              {line.trim()}
                            </p>
                          ))}
                      </div>
                    </Card>
                  )}

                  {Array.isArray(project.phases) && project.phases.length > 0 && (
                    <Card padding="lg">
                      <h2 className="font-kufi text-lg font-bold text-sanad-navy mb-4">
                        {isAr ? 'مراحل تنفيذ المشروع' : 'Project Execution Phases'}
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {project.phases.map((ph, idx) => (
                          <div
                            key={idx}
                            className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-4"
                          >
                            <Badge variant="blue" className="mb-2">
                              {isAr ? `المرحلة ${idx + 1}` : `Phase ${idx + 1}`}
                            </Badge>
                            <h3 className="font-kufi text-sm font-bold text-sanad-navy">
                              {ph.title || ph.name || `Phase ${idx + 1}`}
                            </h3>
                            {ph.description && (
                              <p className="text-xs text-text-body mt-1.5 leading-relaxed">
                                {ph.description}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}

                  {project.type === 'TEAM' && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                          {isAr
                            ? `الفرق المشاركة (${teams.length} / ${project.maxTeams})`
                            : `Project Teams (${teams.length} / ${project.maxTeams})`}
                        </h2>
                        {!myTeamSummary && teams.length < project.maxTeams && (
                          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                            <Plus size={15} />
                            <span>{isAr ? 'تأسيس فريق جديد' : 'Create Team'}</span>
                          </Button>
                        )}
                      </div>

                      {!myTeamSummary && teams.length > 0 && (
                        <div className="flex flex-col gap-2 rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Button variant="accent" size="sm" onClick={searchTeamWithAi} disabled={aiSearching}>
                              <span>
                                {aiSearching
                                  ? isAr ? 'جارٍ البحث...' : 'Searching...'
                                  : isAr ? 'ابحث عن فريق مناسب بالذكاء الاصطناعي' : 'Find a suitable team with AI'}
                              </span>
                            </Button>
                            <span className="text-[11px] text-text-muted">
                              {isAr
                                ? 'اقتراح استرشادي مبني على مهاراتك وتكوين الفرق الفعلي'
                                : 'Advisory suggestion grounded in real team profiles'}
                            </span>
                          </div>
                          {aiNote && <p className="text-xs text-text-body leading-relaxed break-words">{aiNote}</p>}
                        </div>
                      )}

                      {teams.length === 0 ? (
                        <EmptyState
                          icon={Users}
                          title={isAr ? 'لا توجد فرق مشكلة بعد' : 'No Teams Formed Yet'}
                          description={
                            isAr
                              ? 'كن المبادر بإنشاء أول فريق عمل داخل هذا المشروع ودعوة زملائك.'
                              : 'Be the first student to start a team inside this project.'
                          }
                          action={
                            <Button variant="primary" onClick={() => setCreateOpen(true)}>
                              <Plus size={16} />
                              <span>{isAr ? 'إنشاء فريق' : 'Create Team'}</span>
                            </Button>
                          }
                        />
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {visibleTeams.map((tm) => {
                            const isMine = myTeamSummary?.id === tm.id || tm.isMyTeam
                            return (
                              <Card
                                key={tm.id}
                                padding="md"
                                className={cn(isMine && 'ring-2 ring-sanad-blue border-sanad-blue')}
                              >
                                <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
                                  <div className="min-w-0 flex-1">
                                    <h3 className="font-kufi text-base font-bold text-sanad-navy leading-[1.55] break-words">
                                      {tm.name}
                                    </h3>
                                    {tm.goal && (
                                      <p className="text-xs text-text-muted mt-1 line-clamp-2 break-words">
                                        {tm.goal}
                                      </p>
                                    )}
                                  </div>
                                  <Badge variant={isMine ? 'emerald' : 'silver'}>
                                    {tm.slots > 0
                                      ? isAr
                                        ? `${tm.slots} مقاعد متاحة`
                                        : `${tm.slots} open`
                                      : isAr
                                        ? 'مكتمل'
                                        : 'Full'}
                                  </Badge>
                                </div>

                                <div className="mt-4 pt-3 border-t border-sanad-silver/60 flex items-center justify-between gap-2">
                                  {isMine ? (
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      fullWidth
                                      onClick={() => setTab('workspace')}
                                    >
                                      {isAr ? 'فتح مساحة فريقي' : 'Open My Team'}
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      fullWidth
                                      disabled={!!myTeamSummary || tm.slots <= 0}
                                      onClick={() => setJoiningTeam(tm)}
                                    >
                                      {myTeamSummary
                                        ? isAr
                                          ? 'لديك فريق بالفعل'
                                          : 'Already in a team'
                                        : tm.slots <= 0
                                          ? isAr
                                            ? 'الفريق مكتمل'
                                            : 'Team Full'
                                          : isAr
                                            ? 'الانضمام للفريق'
                                            : 'Join Team'}
                                    </Button>
                                  )}
                                </div>
                              </Card>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2A: TEAM WORKSPACE */}
              {tab === 'workspace' && project.type === 'TEAM' && (
                workspace ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Chat & Deliverables Main Column */}
                    <div className="lg:col-span-8 space-y-6">
                      {/* Team Chat */}
                      <Card padding="md" className="flex flex-col">
                        <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-sanad-silver/70">
                          <h2 className="font-kufi text-base font-bold text-sanad-navy">
                            {isAr ? `محادثة فريق ${workspace.name}` : `${workspace.name} Team Chat`}
                          </h2>
                          <Link href={`/practical/team/${workspace.id}/submit`}>
                            <Button variant="accent" size="sm">
                              <Upload size={14} />
                              <span>{isAr ? 'التسليم النهائي' : 'Final Submit'}</span>
                            </Button>
                          </Link>
                        </div>

                        <div className="h-80 overflow-y-auto space-y-3 pe-1 mb-4">
                          {workspace.messages.length === 0 ? (
                            <p className="text-xs text-text-muted text-center py-12">
                              {isAr
                                ? 'ابدأ محادثة الفريق وتنسيق المهام هنا.'
                                : 'Start coordinating tasks with your teammates here.'}
                            </p>
                          ) : (
                            workspace.messages.map((m) => (
                              <div
                                key={m.id}
                                className={cn(
                                  'max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm',
                                  m.isMe
                                    ? 'ms-auto bg-sanad-blue text-white'
                                    : 'me-auto bg-sanad-bg border border-sanad-silver/80 text-sanad-navy'
                                )}
                              >
                                <p className={cn('text-[11px] font-bold mb-1', m.isMe ? 'text-white/80' : 'text-sanad-blue')}>
                                  {m.author} • {m.time}
                                </p>
                                <p className="leading-relaxed whitespace-pre-wrap break-words">{m.text}</p>
                              </div>
                            ))
                          )}
                        </div>

                        <form onSubmit={sendMessage} className="flex items-center gap-2 min-w-0">
                          <div className="flex-1 min-w-0">
                            <Input
                              placeholder={isAr ? 'اكتب رسالة لفريقك...' : 'Message your team...'}
                              value={chatText}
                              onChange={(e) => setChatText(e.target.value)}
                            />
                          </div>
                          <Button type="submit" variant="primary" isLoading={sendingChat} className="shrink-0">
                            <Send size={15} />
                          </Button>
                        </form>
                      </Card>

                      {/* Team Shared Files */}
                      <Card padding="md" className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="font-kufi text-base font-bold text-sanad-navy flex items-center gap-2">
                            <FolderOpen size={18} className="text-sanad-blue" />
                            <span>{isAr ? 'ملفات وموارد الفريق' : 'Shared Team Files'}</span>
                          </h3>
                          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-sanad-blue-soft text-sanad-blue hover:bg-sanad-blue/15 px-3.5 py-2 text-xs font-bold transition-colors">
                            <Upload size={14} />
                            <span>{uploadingFile ? (isAr ? 'جارٍ الرفع...' : 'Uploading...') : isAr ? 'رفع ملف' : 'Upload File'}</span>
                            <input
                              type="file"
                              className="hidden"
                              disabled={uploadingFile}
                              onChange={(e) => {
                                const f = e.target.files?.[0]
                                if (f) handleTeamFileUploadInput(f)
                              }}
                            />
                          </label>
                        </div>

                        <form onSubmit={attachTeamFile} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-5">
                            <Input
                              placeholder={isAr ? 'اسم الملف أو الوثيقة' : 'Document title'}
                              value={fileTitle}
                              onChange={(e) => setFileTitle(e.target.value)}
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <Input
                              dir="ltr"
                              placeholder="https://..."
                              value={fileLink}
                              onChange={(e) => setFileLink(e.target.value)}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Button type="submit" variant="secondary" fullWidth isLoading={uploadingFile}>
                              {isAr ? 'إضافة' : 'Add'}
                            </Button>
                          </div>
                        </form>

                        {workspace.files.length === 0 ? (
                          <p className="text-xs text-text-muted text-center py-4">
                            {isAr ? 'لا توجد ملفات مرفوعة داخل الفريق بعد.' : 'No shared files yet.'}
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {workspace.files.map((f) => (
                              <div
                                key={f.id}
                                className="rounded-xl bg-sanad-bg border border-sanad-silver/80 px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <FileText size={16} className="text-sanad-blue shrink-0" />
                                  <div className="min-w-0">
                                    <p className="font-bold text-sanad-navy truncate">{f.name}</p>
                                    <p className="text-[11px] text-text-muted">
                                      {f.uploadedBy} • {f.time}
                                    </p>
                                  </div>
                                </div>
                                {f.url && (
                                  <a
                                    href={f.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-sanad-blue hover:underline shrink-0"
                                  >
                                    <span>{isAr ? 'فتح' : 'Open'}</span>
                                    <ExternalLink size={13} />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </Card>
                    </div>

                    {/* Team Members Sidebar */}
                    <div className="lg:col-span-4 space-y-4">
                      <Card padding="md">
                        <h3 className="font-kufi text-base font-bold text-sanad-navy mb-4">
                          {isAr ? `أعضاء الفريق (${workspace.members.length})` : `Members (${workspace.members.length})`}
                        </h3>
                        <div className="space-y-3">
                          {workspace.members.map((mem) => (
                            <div
                              key={mem.userId}
                              className="flex items-center gap-3 rounded-xl bg-sanad-bg border border-sanad-silver/70 p-2.5"
                            >
                              <Avatar
                                src={mem.avatar || undefined}
                                name={mem.fullName || mem.name}
                                avatarType={mem.avatarType || undefined}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-sanad-navy truncate">
                                  {mem.fullName || mem.name}
                                </p>
                                <p className="text-[11px] text-text-muted truncate">
                                  {mem.role} • {mem.domain}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </Card>
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    icon={Users}
                    title={isAr ? 'انضم لفريق أو أنشئ فريقك أولًا' : 'Join or Create a Team First'}
                    description={
                      isAr
                        ? 'تُفتح مساحة العمل والمحادثة الجماعية بمجرد انضمامك إلى فريق داخل هذا المشروع.'
                        : 'Team chat and workspace files unlock once you join or create a team.'
                    }
                    action={
                      <Button variant="primary" onClick={() => setTab('overview')}>
                        {isAr ? 'استعراض الفرق المتاحة' : 'Browse Project Teams'}
                      </Button>
                    }
                  />
                )
              )}

              {/* TAB 2B: SOLO SUBMISSIONS */}
              {tab === 'submit' && project.type === 'SOLO' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <Card padding="lg" className="lg:col-span-6">
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy mb-4">
                      {isAr ? 'رفع تسليم فردي جديد' : 'Submit Individual Solution'}
                    </h2>
                    <form onSubmit={handleSoloSubmit} className="space-y-4">
                      <Input
                        required
                        label={isAr ? 'اسم الملف أو التسليم' : 'Submission Title / File Name'}
                        placeholder={isAr ? 'مثال: التقرير التحليلي النهائي.pdf' : 'Final_Report.pdf'}
                        value={soloFileName}
                        onChange={(e) => setSoloFileName(e.target.value)}
                      />
                      <Input
                        dir="ltr"
                        label={isAr ? 'رابط الملف أو المستودع (http / https)' : 'Deliverable Link (Optional)'}
                        placeholder="https://drive.google.com/..."
                        value={soloUrl}
                        onChange={(e) => setSoloUrl(e.target.value)}
                      />
                      <Textarea
                        label={isAr ? 'ملاحظات حول الحل' : 'Implementation Notes'}
                        placeholder={isAr ? 'اشرح باختصار منهجية الحل...' : 'Notes for your instructor...'}
                        value={soloNotes}
                        onChange={(e) => setSoloNotes(e.target.value)}
                      />
                      <Button type="submit" variant="primary" size="lg" fullWidth isLoading={submittingSolo}>
                        <Upload size={16} />
                        <span>{isAr ? 'إرسال التسليم الفردي' : 'Submit Work'}</span>
                      </Button>
                    </form>
                  </Card>

                  <Card padding="lg" className="lg:col-span-6">
                    <h2 className="font-kufi text-lg font-bold text-sanad-navy mb-4">
                      {isAr ? 'تسليماتك السابقة' : 'Previous Submissions'}
                    </h2>
                    {mySubmissions.length === 0 ? (
                      <p className="text-sm text-text-muted text-center py-10">
                        {isAr ? 'لم تقم برفع أي تسليم فردي لهذا المشروع بعد.' : 'No submissions yet.'}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {mySubmissions.map((sub) => (
                          <div
                            key={sub.id}
                            className="rounded-2xl bg-sanad-bg border border-sanad-silver/80 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                              <p className="font-bold text-sm text-sanad-navy truncate min-w-0 flex-1">{sub.fileName}</p>
                              <Badge variant="emerald">{sub.status || 'SUBMITTED'}</Badge>
                            </div>
                            {sub.notes && (
                              <p className="text-xs text-text-body mt-1 leading-relaxed">{sub.notes}</p>
                            )}
                            {sub.fileUrl && (
                              <a
                                href={sub.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-sanad-blue hover:underline mt-2"
                              >
                                <span>{isAr ? 'عرض الرابط المرفق' : 'Open Attached Link'}</span>
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* TAB 3: AI PROJECT ASSISTANT */}
              {tab === 'assistant' && (
                <Card padding="lg" className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                        {isAr ? 'مساعد تخطيط المشروع بالذكاء الاصطناعي' : 'AI Project Breakdown Assistant'}
                      </h2>
                      <p className="text-xs text-text-muted mt-1">
                        {isAr
                          ? 'توليد خطة مراحل عملية وتوزيع أدوار مقترح بناءً على وصف المشروع وأعضاء الفريق.'
                          : 'Generate actionable phases, task assignments, and risk mitigation.'}
                      </p>
                    </div>
                    <Button variant="primary" isLoading={aiLoading} onClick={generateAiPlan}>
                      <Sparkles size={16} />
                      <span>{aiPlan ? (isAr ? 'تحديث الخطة' : 'Regenerate Plan') : isAr ? 'توليد خطة العمل' : 'Generate Plan'}</span>
                    </Button>
                  </div>

                  <div className="rounded-xl bg-sanad-blue-soft/70 border border-sanad-silver px-3.5 py-2.5 text-xs text-sanad-navy flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5 text-sanad-blue" />
                    <span className="leading-relaxed">
                      {isAr
                        ? 'ملاحظة: المخرجات المقترحة هنا إرشادية لتنظيم العمل فقط وليست تقييماً أكاديمياً أو مهنياً رسمياً.'
                        : 'Advisory planning aid only: generated steps are suggestions grounded in your project brief and are not an academic or professional evaluation.'}
                    </span>
                  </div>

                  {aiError && <ErrorState description={aiError} onRetry={generateAiPlan} />}
                  {aiLoading && <LoadingState label={isAr ? 'جارٍ إعداد خطة المشروع...' : 'Building plan...'} />}

                  {aiPlan && !aiLoading && (
                    <div className="space-y-5">
                      {(aiPlan.executiveSummaryAr || aiPlan.executiveSummaryEn) && (
                        <div className="rounded-2xl bg-sanad-bg border border-sanad-silver p-4">
                          <p className="text-xs font-bold text-sanad-blue mb-1.5">
                            {isAr ? 'الملخص التنفيذي:' : 'Executive Summary:'}
                          </p>
                          <p className="text-sm text-sanad-navy leading-relaxed">
                            {isAr ? aiPlan.executiveSummaryAr || aiPlan.executiveSummaryEn : aiPlan.executiveSummaryEn}
                          </p>
                        </div>
                      )}

                      {Array.isArray(aiPlan.phases) && aiPlan.phases.length > 0 && (
                        <div className="space-y-4">
                          {aiPlan.phases.map((ph) => (
                            <div key={ph.phaseNumber} className="rounded-2xl border border-sanad-silver p-4 bg-white">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <h3 className="font-kufi text-sm sm:text-base font-bold text-sanad-navy leading-[1.55]">
                                  {ph.phaseName}
                                </h3>
                                <Badge variant="blue">{ph.duration}</Badge>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(ph.tasks || []).map((task) => (
                                  <div
                                    key={task.id}
                                    className="rounded-xl bg-sanad-bg p-3 border border-sanad-silver/70 text-xs space-y-1.5 min-w-0"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <p className="font-bold text-sanad-navy break-words">{task.title}</p>
                                      {task.track && (
                                        <Badge variant="silver" size="sm">{task.track}</Badge>
                                      )}
                                    </div>
                                    <p className="text-text-body leading-relaxed break-words">{task.description}</p>
                                    {(task.suggestedAssignee || task.practicalImpact) && (
                                      <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                                        {task.suggestedAssignee && (
                                          <span>{isAr ? `المقترح: ${task.suggestedAssignee}` : `Suggested: ${task.suggestedAssignee}`}</span>
                                        )}
                                        {task.practicalImpact && (
                                          <span className="text-sanad-blue">• {task.practicalImpact}</span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {Array.isArray(aiPlan.riskMitigation) && aiPlan.riskMitigation.length > 0 && (
                        <div className="rounded-2xl border border-sanad-silver p-4 bg-sanad-bg space-y-2">
                          <h3 className="font-kufi text-sm font-bold text-sanad-navy leading-[1.55]">
                            {isAr ? 'مخاطر محتملة وخطط معالجتها' : 'Key Risks & Mitigations'}
                          </h3>
                          <div className="space-y-2">
                            {aiPlan.riskMitigation.map((rm, idx) => (
                              <div key={idx} className="rounded-xl bg-white border border-sanad-silver/80 p-3 text-xs">
                                <p className="font-bold text-sanad-navy">{rm.risk}</p>
                                <p className="text-text-body mt-1 leading-relaxed">{rm.mitigation}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              )}

              {/* TAB 4: DUAL INDEPENDENT EVALUATIONS */}
              {tab === 'evaluations' && <DualEvaluationDisplay projectId={project.id} />}
            </>
          )}
        </div>
      </div>

      {/* Create Team Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={isAr ? 'إنشاء فريق عمل جديد' : 'Create Project Team'}
        icon={<Plus size={20} />}
      >
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <Input
            required
            label={isAr ? 'اسم الفريق' : 'Team Name'}
            placeholder={isAr ? 'مثال: فريق النظم الذكية' : 'e.g. Smart Systems Team'}
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
          />
          <Textarea
            label={isAr ? 'هدف الفريق أو فكرة التنفيذ (اختياري)' : 'Team Goal (Optional)'}
            placeholder={isAr ? 'صف خطة فريقكم باختصار...' : 'Briefly describe your approach...'}
            value={teamGoal}
            onChange={(e) => setTeamGoal(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" isLoading={creatingTeam}>
              {isAr ? 'تأكيد إنشاء الفريق' : 'Create Team'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Join Team Modal */}
      <Modal
        open={!!joiningTeam}
        onClose={() => setJoiningTeam(null)}
        title={joiningTeam ? (isAr ? `الانضمام إلى ${joiningTeam.name}` : `Join ${joiningTeam.name}`) : ''}
        icon={<Users size={20} />}
      >
        <form onSubmit={handleJoinTeam} className="space-y-4">
          <Input
            required
            label={isAr ? 'دورك داخل الفريق' : 'Your Role'}
            value={joinRole}
            onChange={(e) => setJoinRole(e.target.value)}
          />
          <Input
            required
            label={isAr ? 'المجال أو التخصص' : 'Domain / Track'}
            value={joinDomain}
            onChange={(e) => setJoinDomain(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setJoiningTeam(null)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" isLoading={joiningBusy}>
              {isAr ? 'تأكيد الانضمام' : 'Confirm Join'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  )
}
