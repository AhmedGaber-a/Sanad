// src/app/practical/[projectId]/page.tsx
'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronRight, Users, User, Clock, BookOpen, Shield,
  CheckCircle2, FileText, Send, Upload, Plus, Download,
  MessageCircle, Paperclip, AlertCircle, X, ChevronDown, ChevronUp,
  FolderGit2, Sparkles, Check
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { DualEvaluationDisplay } from '@/components/project/DualEvaluationDisplay';
import { useAuth } from '@/lib/context/AuthContext';
import { useLanguage } from '@/lib/context/LanguageContext';
import { formatArabicTimeAgo } from '@/lib/utils/timeAgo';
import { checkUploadSize, uploadCommunityFile, communityFileSrc } from '@/lib/utils/communityUpload';

interface ProjectDetails {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: 'TEAM' | 'SOLO';
  maxTeams: number;
  teamsCount: number;
  availableTeamsCount: number;
  domain: string;
  forStudents?: string;
  level: number;
  doctor?: string;
  score: number;
  completionTime: string;
  maxSlots: number;
  isMega: boolean;
  phases: string[];
  companyBackground?: string;
  businessProblem?: string;
  relevantData: string[];
  tasksToSolve: string[];
  expectedDeliverables: string[];
  category: string;
  createdAt?: string;
  updatedAt?: string;
}

interface TeamMemberItem {
  userId: string;
  name: string;
  fullName: string;
  role: string;
  domain: string;
  online: boolean;
  avatar: string;
  avatarType?: 'male' | 'female' | 'hijab' | 'niqab';
}

interface TeamMessageItem {
  id: string;
  author: string;
  authorAvatar?: string;
  authorAvatarType?: 'male' | 'female' | 'hijab' | 'niqab';
  text: string;
  time: string;
  isMe: boolean;
}

interface TeamFileItem {
  id: string;
  name: string;
  size: string;
  type: string;
  url?: string | null;
  uploadedBy: string;
  time: string;
  isMe?: boolean;
}

interface TeamDetails {
  id: string;
  dbId: string;
  slug?: string;
  name: string;
  emoji: string;
  slots: number;
  maxSlots: number;
  level: string;
  goal?: string;
  isLead?: boolean;
  members: TeamMemberItem[];
  messages: TeamMessageItem[];
  files: TeamFileItem[];
}

interface SoloSubmissionItem {
  id: string;
  name: string;
  size: string;
  type: string;
  url?: string | null;
  notes?: string | null;
  createdAt: string;
}

// ─── Create Team Modal (Specifically for this TEAM Project) ───────────────────
function CreateTeamModal({
  projectId,
  projectTitle,
  onClose,
  onTeamCreated,
}: {
  projectId: string;
  projectTitle: string;
  onClose: () => void;
  onTeamCreated: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🚀');
  const [goal, setGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t('team.nameRequired'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          emoji,
          goal: goal.trim(),
          projectId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('team.createFail'));
        return;
      }

      onTeamCreated();
      onClose();
    } catch {
      setError(t('pj.serverErr'));
    } finally {
      setLoading(false);
    }
  };

  const EMOJIS = ['🚀', '⚡', '🔥', '💡', '🛡️', '🌟', '🤖', '🎯'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100">
        <div className="bg-gradient-to-r from-brand-navy to-brand-blue px-6 py-5 flex items-center justify-between text-white">
          <div>
            <h3 className="font-extrabold text-base">{t('team.createTitle')}</h3>
            <p className="text-xs text-white/70 truncate max-w-xs">{projectTitle}</p>
          </div>
          <button onClick={onClose} className="p-1 text-white/60 hover:text-white rounded-full">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 text-red-600 text-xs p-3 rounded-xl border border-red-200 flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-text-primary mb-1">{t('team.icon')}</label>
            <div className="flex gap-2">
              {EMOJIS.map((em) => (
                <button
                  type="button"
                  key={em}
                  onClick={() => setEmoji(em)}
                  className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border transition-all ${
                    emoji === em ? 'border-brand-orange bg-orange-50 scale-110 shadow-xs' : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-primary mb-1">
              {t('team.name')} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('pj.teamNamePh')}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-gray-50 focus:ring-2 focus:ring-brand-orange outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-text-primary mb-1">{t('team.goal')}</label>
            <textarea
              rows={3}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder={t('pj.teamGoalPh')}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs bg-gray-50 focus:ring-2 focus:ring-brand-orange outline-none resize-none"
            />
          </div>

          <div className="flex gap-2 pt-2 border-t border-gray-100">
            <Button variant="ghost" fullWidth type="button" onClick={onClose} className="rounded-xl">
              {t('common.cancel')}
            </Button>
            <Button variant="primary" fullWidth type="submit" isLoading={loading} className="rounded-xl font-bold">
              {t('team.createBtn')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Main Project Page Component ──────────────────────────────────────────────
export default function ProjectWorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.projectId as string;
  const { user, isAuthenticated } = useAuth();
  const { t, lang } = useLanguage();

  const [project, setProject] = useState<ProjectDetails | null>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [myTeam, setMyTeam] = useState<TeamDetails | null>(null);
  const [mySubmissions, setMySubmissions] = useState<SoloSubmissionItem[]>([]);
  const [availableTeamsCount, setAvailableTeamsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<'unauthorized' | 'forbidden' | 'not_found' | null>(null);

  // Tabs for Team Workspace
  const [teamTab, setTeamTab] = useState<'overview' | 'chat' | 'files' | 'members'>('overview');

  // Modals & form state
  const [createTeamModalOpen, setCreateTeamModalOpen] = useState(false);
  const [joiningTeamId, setJoiningTeamId] = useState<string | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [uploadingTeamFile, setUploadingTeamFile] = useState(false);
  const [submittingSolo, setSubmittingSolo] = useState(false);
  const [soloNote, setSoloNote] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const teamFileInputRef = useRef<HTMLInputElement>(null);
  const soloFileInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const loadProjectData = useCallback(async () => {
    try {
      setLoading(true);
      setAccessError(null);
      const res = await fetch(`/api/projects/${projectId}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        setProject(data.project);
        setTeams(data.teams || []);
        setMyTeam(data.myTeam || null);
        setMySubmissions(data.mySubmissions || []);
        setAvailableTeamsCount(data.project?.availableTeamsCount ?? 0);
      } else {
        setProject(null);
        if (res.status === 401) {
          setAccessError('unauthorized');
        } else if (res.status === 403) {
          setAccessError('forbidden');
        } else {
          setAccessError('not_found');
        }
      }
    } catch (err) {
      console.error('Failed to load project details:', err);
      setProject(null);
      setAccessError('not_found');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  useEffect(() => {
    if (teamTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [myTeam?.messages, teamTab]);

  // Join an existing team under this project
  const handleJoinTeam = async (teamId: string) => {
    if (!isAuthenticated) {
      router.push(`/auth/login?redirect=/practical/${projectId}`);
      return;
    }

    setJoiningTeamId(teamId);
    try {
      const res = await fetch('/api/teams/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId, role: 'Software Engineer', domain: 'Engineering' }),
      });

      const data = await res.json();
      if (!res.ok) {
        setStatusMessage(data.error || t('team.joinFail'));
        return;
      }

      setStatusMessage(t('pj.joinOk'));
      await loadProjectData();
      setTeamTab('chat');
    } catch {
      setStatusMessage(t('team.joinError'));
    } finally {
      setJoiningTeamId(null);
    }
  };

  // Send team message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !myTeam) return;

    const text = messageInput.trim();
    setMessageInput('');
    setSendingMessage(true);

    try {
      const res = await fetch(`/api/teams/${myTeam.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'message', text }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.message) {
          setMyTeam((prev) =>
            prev ? { ...prev, messages: [...prev.messages, data.message] } : prev
          );
        }
      }
    } catch (err) {
      console.error('Failed to send team message:', err);
    } finally {
      setSendingMessage(false);
    }
  };

  // Upload team deliverable file (TeamFile) — uploads actual file bytes to private Vercel Blob first (F-21)
  const handleUploadTeamFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !myTeam) return;

    const sizeErr = checkUploadSize(f, 'file');
    if (sizeErr) {
      setStatusMessage(sizeErr);
      if (teamFileInputRef.current) teamFileInputRef.current.value = '';
      return;
    }

    setUploadingTeamFile(true);
    const sizeStr = `${(f.size / 1024).toFixed(0)} KB`;
    const ext = f.name.split('.').pop() || 'doc';

    try {
      const uploadedUrl = await uploadCommunityFile(f, 'file');
      const res = await fetch(`/api/teams/${myTeam.id}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'file',
          fileName: f.name,
          fileSize: sizeStr,
          fileType: ext,
          fileUrl: uploadedUrl,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.file) {
        setMyTeam((prev) =>
          prev ? { ...prev, files: [data.file, ...prev.files] } : prev
        );
        setStatusMessage(t('team.outputOk'));
      } else {
        setStatusMessage(data.error || t('sub.fail'));
      }
    } catch (err) {
      console.error('Failed to upload deliverable file:', err);
      setStatusMessage(err instanceof Error ? err.message : t('sub.error'));
    } finally {
      setUploadingTeamFile(false);
      if (teamFileInputRef.current) teamFileInputRef.current.value = '';
    }
  };

  // Submit Solo Project File (SoloSubmission) — uploads actual file bytes to private Vercel Blob first (F-21)
  const handleUploadSoloFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !project) return;

    const sizeErr = checkUploadSize(f, 'file');
    if (sizeErr) {
      setStatusMessage(sizeErr);
      if (soloFileInputRef.current) soloFileInputRef.current.value = '';
      return;
    }

    setSubmittingSolo(true);
    const sizeStr = `${(f.size / 1024).toFixed(0)} KB`;
    const ext = f.name.split('.').pop() || 'pdf';

    try {
      const uploadedUrl = await uploadCommunityFile(f, 'file');
      const res = await fetch(`/api/projects/${project.id}/submissions`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: f.name,
          fileSize: sizeStr,
          fileType: ext,
          fileUrl: uploadedUrl,
          notes: soloNote,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMySubmissions((prev) => [data.submission, ...prev]);
        setSoloNote('');
        setStatusMessage(t('sub.ok'));
      } else {
        setStatusMessage(data.error || t('sub.fail'));
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : t('sub.error'));
    } finally {
      setSubmittingSolo(false);
      if (soloFileInputRef.current) soloFileInputRef.current.value = '';
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="bg-bg-cream min-h-screen flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 border-4 border-brand-orange border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-text-muted">{t('proj.loading')}</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!project) {
    return (
      <AppLayout>
        <div className="bg-bg-cream min-h-screen flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md text-center shadow-sm border border-gray-100">
            <div className="text-5xl mb-3">
              {accessError === 'unauthorized' || accessError === 'forbidden' ? '🔒' : '📂'}
            </div>
            <h2 className="text-xl font-extrabold text-text-primary mb-2">
              {accessError === 'unauthorized'
                ? 'يرجى تسجيل الدخول'
                : accessError === 'forbidden'
                ? 'غير مصرح لك بعرض هذا المشروع'
                : t('proj.notFound')}
            </h2>
            <p className="text-xs text-text-muted mb-6">
              {accessError === 'unauthorized'
                ? 'سجّل دخولك للوصول إلى هذا المشروع الأكاديمي أو العملي.'
                : accessError === 'forbidden'
                ? 'هذا المشروع مقيد بالطلاب المسجلين في الشعبة الدراسية أو المحاضر المعيّن فقط.'
                : t('proj.notFoundSub')}
            </p>
            <div className="flex items-center justify-center gap-3">
              {accessError === 'unauthorized' ? (
                <Link href={`/auth/login?redirect=${encodeURIComponent(`/practical/${projectId}`)}`}>
                  <Button variant="primary" className="rounded-xl font-bold">
                    {t('solo.loginSubmit')}
                  </Button>
                </Link>
              ) : (
                <Link href="/practical">
                  <Button variant="primary" className="rounded-xl font-bold">
                    {t('proj.backToList')}
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      {createTeamModalOpen && (
        <CreateTeamModal
          projectId={project.id}
          projectTitle={project.title}
          onClose={() => setCreateTeamModalOpen(false)}
          onTeamCreated={async () => {
            await loadProjectData();
            setTeamTab('chat');
          }}
        />
      )}

      <div className="bg-bg-cream min-h-screen pb-20">
        {/* Project Header Banner */}
        <div className="bg-gradient-to-r from-brand-navy via-brand-blue to-brand-navy text-white py-10 md:py-14">
          <div className="section-container">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-xs text-white/60 mb-4 flex-wrap">
              <Link href="/" className="hover:text-white">{t('nav.home')}</Link>
              <ChevronRight size={12} className="rtl:rotate-180" />
              <Link href="/practical" className="hover:text-white">{t('proj.breadcrumb')}</Link>
              <ChevronRight size={12} className="rtl:rotate-180" />
              <span className="text-brand-orange font-bold">
                {project.type === 'TEAM' ? t('proj.teamType') : t('proj.soloType')}
              </span>
              <ChevronRight size={12} className="rtl:rotate-180" />
              <span className="text-white/90 line-clamp-1">{project.title}</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <Badge variant="orange" className="text-xs">
                    {project.category || project.domain}
                  </Badge>
                  <span className="text-xs bg-white/10 px-3 py-0.5 rounded-full font-bold">
                    Level {project.level}
                  </span>
                  {project.type === 'TEAM' ? (
                    <span className="text-xs bg-yellow-400/20 text-yellow-300 px-3 py-0.5 rounded-full font-bold border border-yellow-400/30">
                      {t('proj.teamBadge')}
                    </span>
                  ) : (
                    <span className="text-xs bg-purple-400/20 text-purple-300 px-3 py-0.5 rounded-full font-bold border border-purple-400/30">
                      {t('proj.soloBadge')}
                    </span>
                  )}
                  {myTeam && (
                    <span className="text-xs bg-green-500/20 text-green-300 px-3 py-0.5 rounded-full font-extrabold border border-green-400/30 flex items-center gap-1">
                      <CheckCircle2 size={12} /> {t('proj.inTeam')} {myTeam.emoji} {myTeam.name}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl md:text-3xl lg:text-4xl font-black mb-3 leading-tight max-w-3xl">
                  {project.title}
                </h1>

                <div className="flex flex-wrap gap-4 text-xs md:text-sm text-blue-200">
                  {project.doctor && (
                    <span className="flex items-center gap-1 font-semibold text-white">
                      <Shield size={14} className="text-brand-orange" /> {project.doctor}
                    </span>
                  )}
                  {project.createdAt && (
                    <span className="flex items-center gap-1 text-orange-200 font-semibold" title={formatArabicTimeAgo(project.createdAt).exact}>
                      <Clock size={14} className="text-brand-orange" /> {t('proj.publishedAt')} {formatArabicTimeAgo(project.createdAt).exact} ({formatArabicTimeAgo(project.createdAt).relative})
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Clock size={14} /> {project.completionTime}
                  </span>
                  <span className="flex items-center gap-1 text-yellow-300 font-bold">
                    <BookOpen size={14} /> +{project.score} pts
                  </span>
                  {project.type === 'TEAM' && (
                    <span className="flex items-center gap-1 bg-white/15 px-3 py-0.5 rounded-full text-white font-bold">
                      <Users size={14} /> {t('proj.slotsAvail')} {availableTeamsCount} {t('pj.of')} {project.maxTeams} {t('pj.teams')}
                    </span>
                  )}
                </div>
              </div>

              {/* Header Action Button for TEAM */}
              {project.type === 'TEAM' && !myTeam && (
                <div className="flex items-center gap-3">
                  <Button
                    variant="primary"
                    onClick={() => {
                      if (!isAuthenticated) {
                        router.push(`/auth/login?redirect=/practical/${projectId}`);
                        return;
                      }
                      setCreateTeamModalOpen(true);
                    }}
                    disabled={availableTeamsCount <= 0}
                    className="rounded-2xl px-6 py-3 font-bold text-sm shadow-lg whitespace-nowrap"
                  >
                    <Plus size={16} className="me-1" />
                    {availableTeamsCount > 0 ? t('proj.newTeam') : t('proj.full')}
                  </Button>
                </div>
              )}
            </div>

            {/* Team Workspace Navigation Tabs (When enrolled in a Team) */}
            {project.type === 'TEAM' && myTeam && (
              <div className="flex gap-2 mt-8 overflow-x-auto pb-1">
                {[
                  { id: 'overview', label: t('tabs.overview'), icon: <FileText size={16} /> },
                  { id: 'chat', label: `${t('tabs.chat')} (${myTeam.messages.length})`, icon: <MessageCircle size={16} /> },
                  { id: 'files', label: `${t('tabs.files')} (${myTeam.files.length})`, icon: <Upload size={16} /> },
                  { id: 'members', label: `${t('tabs.members')} (${myTeam.members.length}/${myTeam.maxSlots})`, icon: <Users size={16} /> },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setTeamTab(tab.id as typeof teamTab)}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
                      teamTab === tab.id
                        ? 'bg-white text-brand-navy shadow-md scale-105'
                        : 'text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Global Notifications */}
        {statusMessage && (
          <div className="section-container mt-6">
            <div className="bg-blue-50 border border-blue-200 text-blue-900 p-4 rounded-2xl text-xs md:text-sm flex items-center justify-between shadow-xs">
              <span className="font-semibold">{statusMessage}</span>
              <button onClick={() => setStatusMessage(null)} className="text-blue-600 hover:text-blue-800">
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {/* ─── CASE A: TEAM PROJECT ────────────────────────────────────────── */}
        {project.type === 'TEAM' && (
          <div className="section-container py-8">
            {/* If Student is Enrolled in a Team: Render Team Workspace Tabs */}
            {myTeam ? (
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                {/* 1. OVERVIEW TAB */}
                {teamTab === 'overview' && (
                  <div className="p-6 md:p-8 space-y-6">
                    <div>
                      <h2 className="text-lg font-black text-text-primary mb-2">{t('overview.title')}</h2>
                      <p className="text-sm text-text-body leading-relaxed">{project.description}</p>
                    </div>

                    {project.companyBackground && (
                      <div className="bg-gray-50/70 p-5 rounded-2xl border border-gray-100">
                        <h3 className="font-bold text-sm text-text-primary mb-1">{t('sec.context')}</h3>
                        <p className="text-xs text-text-body leading-relaxed">{project.companyBackground}</p>
                      </div>
                    )}

                    {project.businessProblem && (
                      <div className="bg-orange-50/50 p-5 rounded-2xl border border-orange-100">
                        <h3 className="font-bold text-sm text-brand-orange mb-1">{t('sec.problem')}</h3>
                        <p className="text-xs text-text-body leading-relaxed">{project.businessProblem}</p>
                      </div>
                    )}

                    {project.tasksToSolve?.length > 0 && (
                      <div>
                        <h3 className="font-bold text-sm text-text-primary mb-3">{t('sec.tasks')}</h3>
                        <ul className="space-y-2">
                          {project.tasksToSolve.map((task, i) => (
                            <li key={i} className="flex items-start gap-3 text-xs md:text-sm text-text-body">
                              <span className="w-5 h-5 bg-brand-orange/10 text-brand-orange rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              <span className="leading-relaxed">{task}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {project.expectedDeliverables?.length > 0 && (
                      <div>
                        <h3 className="font-bold text-sm text-text-primary mb-3">{t('sec.deliverables')}</h3>
                        <ul className="space-y-2">
                          {project.expectedDeliverables.map((item, i) => (
                            <li key={i} className="flex items-start gap-2.5 text-xs md:text-sm text-text-body">
                              <CheckCircle2 size={16} className="text-green-600 mt-0.5 flex-shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Dual Independent Evaluation System (Section 6) */}
                    <div className="pt-4 border-t border-gray-100">
                      <DualEvaluationDisplay projectId={project.id} />
                    </div>
                  </div>
                )}

                {/* 2. CHAT TAB (Real DB-backed message board) */}
                {teamTab === 'chat' && (
                  <div className="flex flex-col h-[560px]">
                    <div className="p-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{myTeam.emoji}</span>
                        <div>
                          <h3 className="font-extrabold text-sm text-text-primary">{myTeam.name} — {t('pj.teamChat')}</h3>
                          <p className="text-[11px] text-text-muted">{t('chat.sub')}</p>
                        </div>
                      </div>
                      <span className="text-xs bg-white px-3 py-1 rounded-full border border-gray-200 font-bold text-text-muted">
                        {myTeam.members.length} {t('pj.members')}
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/50">
                      {myTeam.messages.length === 0 ? (
                        <div className="text-center py-20 text-text-muted text-xs">
                          {t('chat.empty')}
                        </div>
                      ) : (
                        myTeam.messages.map((msg) => (
                          <div key={msg.id} className={`flex items-end gap-2 ${msg.isMe ? 'flex-row-reverse' : ''}`}>
                            {!msg.isMe && (
                              <Avatar
                                src={msg.authorAvatar}
                                avatarType={msg.authorAvatarType}
                                name={msg.author}
                                size="xs"
                                className="flex-shrink-0 mb-1"
                              />
                            )}
                            <div className={`max-w-[75%] ${msg.isMe ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                              {!msg.isMe && <span className="text-[11px] font-bold text-text-muted px-1">{msg.author}</span>}
                              <div
                                className={`px-4 py-2.5 rounded-2xl text-xs md:text-sm shadow-xs leading-relaxed ${
                                  msg.isMe
                                    ? 'bg-brand-orange text-white rounded-ee-none'
                                    : 'bg-white border border-gray-100 text-text-primary rounded-ss-none'
                                }`}
                              >
                                {msg.text}
                              </div>
                              <span className="text-[9px] text-text-muted px-1">{msg.time}</span>
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={chatBottomRef} />
                    </div>

                    <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-gray-100 flex items-center gap-2">
                      <input
                        type="text"
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        placeholder={t('chat.writePh')}
                        className="flex-1 px-4 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-brand-orange"
                      />
                      <Button
                        variant="primary"
                        type="submit"
                        disabled={!messageInput.trim() || sendingMessage}
                        className="rounded-full px-5 py-2.5 font-bold text-xs"
                      >
                        <Send size={15} className="me-1 rtl:rotate-180" /> {t('pj.send')}
                      </Button>
                    </form>
                  </div>
                )}

                {/* 3. FILES TAB (Dedicated Deliverables section) */}
                {teamTab === 'files' && (
                  <div className="p-6 md:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                      <div>
                        <h3 className="font-black text-lg text-text-primary">{t('files.title')}</h3>
                        <p className="text-xs text-text-muted">{t('files.sub')}</p>
                      </div>

                      <input
                        type="file"
                        ref={teamFileInputRef}
                        onChange={handleUploadTeamFile}
                        className="hidden"
                      />
                      <Button
                        variant="primary"
                        onClick={() => teamFileInputRef.current?.click()}
                        isLoading={uploadingTeamFile}
                        className="rounded-xl px-5 font-bold text-xs"
                      >
                        <Upload size={15} className="me-1.5" /> {t('files.upload')}
                      </Button>
                    </div>

                    {/* Upload Dropzone */}
                    <div
                      onClick={() => teamFileInputRef.current?.click()}
                      className="border-2 border-dashed border-gray-200 hover:border-brand-orange rounded-3xl p-8 text-center cursor-pointer bg-orange-50/20 hover:bg-orange-50/40 transition-all"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-orange-100 text-brand-orange flex items-center justify-center mx-auto mb-2">
                        <Upload size={22} className={uploadingTeamFile ? 'animate-bounce' : ''} />
                      </div>
                      <p className="text-sm font-bold text-text-primary">{t('files.pick')}</p>
                      <p className="text-xs text-text-muted mt-1">PDF, DOCX, ZIP, PPTX — {t('pj.maxSize')}</p>
                    </div>

                    {/* Deliverables List */}
                    <div className="space-y-3">
                      {myTeam.files.length === 0 ? (
                        <div className="text-center py-10 text-text-muted text-xs">
                          {t('files.empty')}
                        </div>
                      ) : (
                        myTeam.files.map((file) => {
                          const safeHref = communityFileSrc(file.url);
                          return (
                            <div
                              key={file.id}
                              className="flex items-center justify-between p-4 bg-gray-50/70 rounded-2xl border border-gray-100 hover:border-brand-orange/40 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-lg flex-shrink-0">
                                  📄
                                </span>
                                <div className="min-w-0">
                                  <p className="font-bold text-sm text-text-primary truncate">{file.name}</p>
                                  <p className="text-[11px] text-text-muted">
                                    {file.size} · {t('pj.by')} {file.uploadedBy} · {file.time}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {safeHref && (
                                  <a
                                    href={safeHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-bold text-brand-blue hover:text-brand-orange flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-gray-200"
                                  >
                                    <Download size={13} />
                                  </a>
                                )}
                                <span className="text-xs font-bold text-green-700 bg-green-50 px-3 py-1 rounded-full border border-green-200">
                                  {t('files.logged')}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* 4. MEMBERS TAB */}
                {teamTab === 'members' && (
                  <div className="p-6 md:p-8 space-y-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-black text-lg text-text-primary">{t('members.title')}</h3>
                        <p className="text-xs text-text-muted">
                          {myTeam.members.length} {t('pj.outOfSlots')} {myTeam.maxSlots} {t('pj.registeredMembers')}
                        </p>
                      </div>
                      <span className="text-xs font-bold px-3 py-1 rounded-full bg-green-100 text-green-700">
                        {myTeam.slots} {t('pj.seatsLeft')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {myTeam.members.map((m) => (
                        <div key={m.userId} className="flex items-center gap-3.5 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                          <Avatar
                            src={m.avatar}
                            avatarType={m.avatarType}
                            name={m.name}
                            size="md"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm text-text-primary truncate">{m.fullName || m.name}</p>
                            <p className="text-xs text-brand-orange font-semibold">{m.role}</p>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-200 text-text-body font-bold">
                            {m.domain}
                          </span>
                        </div>
                      ))}

                      {Array.from({ length: myTeam.slots }).map((_, i) => (
                        <div
                          key={`empty-${i}`}
                          className="flex items-center gap-3 p-4 border-2 border-dashed border-gray-200 rounded-2xl text-gray-400"
                        >
                          <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center font-bold text-xs">
                            +
                          </div>
                          <div>
                            <p className="text-xs font-bold text-text-primary">{t('members.openSlot')}</p>
                            <p className="text-[10px] text-text-muted">{t('members.openSlotSub')}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* If Student NOT in a team yet: Show project details, available teams counter, create team, and existing teams list */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left 2 Cols: Project Requirements & Tasks */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
                    <h2 className="text-lg font-black text-text-primary mb-3">{t('details.title')}</h2>
                    <p className="text-sm text-text-body leading-relaxed mb-6">{project.description}</p>

                    {project.companyBackground && (
                      <div className="bg-gray-50/80 p-5 rounded-2xl border border-gray-100 mb-4">
                        <h3 className="font-bold text-sm text-text-primary mb-1">{t('details.context')}</h3>
                        <p className="text-xs text-text-body leading-relaxed">{project.companyBackground}</p>
                      </div>
                    )}

                    {project.businessProblem && (
                      <div className="bg-orange-50/40 p-5 rounded-2xl border border-orange-100 mb-6">
                        <h3 className="font-bold text-sm text-brand-orange mb-1">{t('details.problem')}</h3>
                        <p className="text-xs text-text-body leading-relaxed">{project.businessProblem}</p>
                      </div>
                    )}

                    {project.tasksToSolve?.length > 0 && (
                      <div className="mb-6">
                        <h3 className="font-bold text-sm text-text-primary mb-3">{t('sec.tasks')}</h3>
                        <ul className="space-y-2.5">
                          {project.tasksToSolve.map((tItem, i) => (
                            <li key={i} className="flex items-start gap-3 text-xs md:text-sm text-text-body">
                              <span className="w-5 h-5 bg-brand-orange/10 text-brand-orange rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              <span className="leading-relaxed">{tItem}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {project.expectedDeliverables?.length > 0 && (
                      <div>
                        <h3 className="font-bold text-sm text-text-primary mb-3">{t('details.deliverables')}</h3>
                        <ul className="space-y-2">
                          {project.expectedDeliverables.map((dItem, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs md:text-sm text-text-body">
                              <CheckCircle2 size={15} className="text-green-600 mt-0.5 flex-shrink-0" />
                              <span>{dItem}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Dual Independent Evaluation System (Section 6) */}
                    <div className="pt-4 border-t border-gray-100">
                      <DualEvaluationDisplay projectId={project.id} />
                    </div>
                  </div>
                </div>

                {/* Right Col: Available Teams Quota & Team Selection */}
                <div className="space-y-6">
                  {/* Quota Banner */}
                  <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-text-muted">{t('details.slots')}</span>
                      <span className="text-xs font-mono font-bold text-brand-orange bg-orange-50 px-2.5 py-0.5 rounded-full">
                        {availableTeamsCount} {t('pj.available')} / {project.maxTeams} {t('pj.maxLimit')}
                      </span>
                    </div>

                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-brand-orange to-green-500 rounded-full transition-all"
                        style={{ width: `${(teams.length / project.maxTeams) * 100}%` }}
                      />
                    </div>

                    <p className="text-xs text-text-muted leading-relaxed">
                      {t('pj.p1')} <strong>{t('pj.p2')}</strong> {t('pj.p3')} <strong>{t('pj.p4')}</strong> {t('pj.p5')}
                    </p>

                    <Button
                      variant="primary"
                      fullWidth
                      onClick={() => {
                        if (!isAuthenticated) {
                          router.push(`/auth/login?redirect=/practical/${projectId}`);
                          return;
                        }
                        setCreateTeamModalOpen(true);
                      }}
                      disabled={availableTeamsCount <= 0}
                      className="rounded-xl py-3 font-bold text-xs"
                    >
                      <Plus size={16} className="me-1" />
                      {availableTeamsCount > 0 ? t('proj.newTeam') : t('proj.allFull')}
                    </Button>
                  </div>

                  {/* Existing Teams List */}
                  <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                    <h3 className="font-extrabold text-sm text-text-primary">{t('pj.teamsList')} ({teams.length})</h3>

                    {teams.length === 0 ? (
                      <div className="text-center py-8 text-text-muted text-xs">
                        {t('pj.noTeams')}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {teams.map((tItem) => (
                          <div
                            key={tItem.id}
                            className="p-4 bg-gray-50 rounded-2xl border border-gray-100 hover:border-brand-orange/30 transition-all space-y-3"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-2xl">{tItem.emoji}</span>
                                <div>
                                  <h4 className="font-extrabold text-sm text-text-primary">{tItem.name}</h4>
                                  <p className="text-[10px] text-text-muted">
                                    {tItem.membersCount} / {tItem.maxSlots} {t('pj.members')}
                                  </p>
                                </div>
                              </div>

                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  tItem.slots > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {tItem.slots > 0 ? `${tItem.slots} ${t('pj.seatsWord')}` : t('teams.complete')}
                              </span>
                            </div>

                            {tItem.goal && (
                              <p className="text-xs text-text-body line-clamp-2 italic">
                                &ldquo;{tItem.goal}&rdquo;
                              </p>
                            )}

                            <Button
                              variant="outline"
                              size="sm"
                              fullWidth
                              disabled={tItem.slots <= 0 || joiningTeamId === tItem.id}
                              isLoading={joiningTeamId === tItem.id}
                              onClick={() => handleJoinTeam(tItem.dbId || tItem.id)}
                              className="rounded-xl text-xs font-bold hover:bg-brand-orange hover:text-white hover:border-brand-orange"
                            >
                              {t('teams.join')}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── CASE B: SOLO PROJECT ────────────────────────────────────────── */}
        {project.type === 'SOLO' && (
          <div className="section-container py-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left 2 Cols: Project Requirements uploaded by Professor */}
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
                  <h2 className="text-lg font-black text-text-primary mb-3">{t('solo.title')}</h2>
                  <p className="text-sm text-text-body leading-relaxed mb-6">{project.description}</p>

                  {project.companyBackground && (
                    <div className="bg-gray-50/80 p-5 rounded-2xl border border-gray-100 mb-4">
                      <h3 className="font-bold text-sm text-text-primary mb-1">{t('solo.context')}</h3>
                      <p className="text-xs text-text-body leading-relaxed">{project.companyBackground}</p>
                    </div>
                  )}

                  {project.businessProblem && (
                    <div className="bg-orange-50/40 p-5 rounded-2xl border border-orange-100 mb-6">
                      <h3 className="font-bold text-sm text-brand-orange mb-1">{t('solo.problem')}</h3>
                      <p className="text-xs text-text-body leading-relaxed">{project.businessProblem}</p>
                    </div>
                  )}

                  {project.tasksToSolve?.length > 0 && (
                    <div className="mb-6">
                      <h3 className="font-bold text-sm text-text-primary mb-3">{t('solo.tasks')}</h3>
                      <ul className="space-y-2.5">
                        {project.tasksToSolve.map((task, i) => (
                          <li key={i} className="flex items-start gap-3 text-xs md:text-sm text-text-body">
                            <span className="w-5 h-5 bg-brand-orange/10 text-brand-orange rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <span className="leading-relaxed">{task}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {project.expectedDeliverables?.length > 0 && (
                    <div>
                      <h3 className="font-bold text-sm text-text-primary mb-3">{t('details.deliverables')}</h3>
                      <ul className="space-y-2">
                        {project.expectedDeliverables.map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs md:text-sm text-text-body">
                            <CheckCircle2 size={15} className="text-green-600 mt-0.5 flex-shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Dual Independent Evaluation System (Section 6) */}
                <DualEvaluationDisplay projectId={project.id} />
              </div>

              {/* Right Col: Direct Solo Workspace & Deliverable Submission */}
              <div className="space-y-6">
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                      <Upload size={18} />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm text-text-primary">{t('solo.space')}</h3>
                      <p className="text-[11px] text-text-muted">{t('solo.sub')}</p>
                    </div>
                  </div>

                  {!isAuthenticated ? (
                    <div className="text-center py-6 space-y-3">
                      <p className="text-xs text-text-muted">{t('solo.loginNeed')}</p>
                      <Link href={`/auth/login?redirect=/practical/${projectId}`}>
                        <Button variant="primary" size="sm" fullWidth className="rounded-xl font-bold">
                          {t('solo.loginSubmit')}
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Notes textarea */}
                      <div>
                        <label className="block text-xs font-bold text-text-primary mb-1">
                          {t('solo.notes')}
                        </label>
                        <textarea
                          rows={3}
                          value={soloNote}
                          onChange={(e) => setSoloNote(e.target.value)}
                          placeholder={t('solo.notesPh')}
                          className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange resize-none"
                        />
                      </div>

                      {/* File selector */}
                      <input
                        type="file"
                        ref={soloFileInputRef}
                        onChange={handleUploadSoloFile}
                        className="hidden"
                      />
                      <div
                        onClick={() => soloFileInputRef.current?.click()}
                        className="border-2 border-dashed border-gray-200 hover:border-brand-orange rounded-2xl p-6 text-center cursor-pointer bg-gray-50/50 hover:bg-orange-50/30 transition-all"
                      >
                        <Upload size={24} className="mx-auto text-brand-orange mb-2" />
                        <p className="text-xs font-bold text-text-primary">{t('solo.pick')}</p>
                        <p className="text-[10px] text-text-muted mt-1">PDF, DOCX, ZIP, PPTX — {t('pj.maxSize')}</p>
                      </div>

                      {submittingSolo && (
                        <div className="flex items-center justify-center gap-2 text-xs text-brand-orange font-bold">
                          <span className="w-4 h-4 border-2 border-brand-orange border-t-transparent rounded-full animate-spin" />
                          <span>{t('solo.submitting')}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Submissions History for this student */}
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-3">
                  <h4 className="font-extrabold text-xs text-text-muted uppercase tracking-wider">
                    {t('pj.submissionsHistory')} ({mySubmissions.length})
                  </h4>

                  {mySubmissions.length === 0 ? (
                    <p className="text-xs text-text-muted py-4 text-center">
                      {t('solo.none')}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {mySubmissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-3 bg-gray-50 rounded-2xl border border-gray-100 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-text-primary truncate max-w-[170px]">{sub.name}</span>
                            <span className="text-[10px] text-green-700 bg-green-50 px-2 py-0.5 rounded-full font-bold">
                              {t('solo.done')}
                            </span>
                          </div>
                          <p className="text-[10px] text-text-muted">
                            {sub.size} · {new Date(sub.createdAt).toLocaleDateString()}
                          </p>
                          {sub.notes && (
                            <p className="text-[11px] text-text-body bg-white p-2 rounded-lg border border-gray-100">
                              {sub.notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
