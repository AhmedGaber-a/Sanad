'use client'
import { ElectiveChoice } from '@/components/student/ElectiveChoice'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  User,
  Award,
  Briefcase,
  BookOpen,
  Plus,
  X,
  Save,
  CheckCircle2,
  AlertCircle,
  Link2,
  ArrowLeft,
  ArrowRight,
  Pencil,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { LoadingState, ErrorState } from '@/components/ui/StateDisplay'
import { AcademicYearCard } from '@/components/profile/AcademicYearCard'
import { AvailabilityCard } from '@/components/profile/AvailabilityCard'
import { useAuth } from '@/lib/context/AuthContext'
import { useLanguage } from '@/lib/context/LanguageContext'

interface ProfilePayload {
  id: string
  name: string
  fullName?: string | null
  email: string
  college: string
  specialty?: string | null
  avatar?: string | null
  avatarType?: 'male' | 'female' | 'MALE' | 'FEMALE' | null
  points: number
  bio?: string | null
  resumeUrl?: string | null
  skills: string[]
  socialLinks?: Record<string, string> | null
  priorProjects?: Array<{ id: string; title: string; skill: string; desc: string }>
  teams?: Array<{ id: string; name: string; projectTitle?: string }>
  enrolledCourses?: Array<{ id: string; courseName: string; offeringId: string; projectsCount: number }>
}

export default function StudentProfilePage() {
  const { user, isLoading: authLoading, refreshUser } = useAuth()
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const [profile, setProfile] = useState<ProfilePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [fullName, setFullName] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [bio, setBio] = useState('')
  const [resumeUrl, setResumeUrl] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [skillInput, setSkillInput] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [github, setGithub] = useState('')
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveErr, setSaveErr] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/profile', {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!res.ok) {
        setError(isAr ? 'تعذر تحميل الملف الشخصي.' : 'Failed to load profile.')
        return
      }
      const data: ProfilePayload = await res.json()
      setProfile(data)
      setFullName(data.fullName || data.name || '')
      setSpecialty(data.specialty || '')
      setBio(data.bio || '')
      setResumeUrl(data.resumeUrl || '')
      setSkills(Array.isArray(data.skills) ? data.skills : [])
      setLinkedin(data.socialLinks?.linkedin || '')
      setGithub(data.socialLinks?.github || data.socialLinks?.facebook || '')
    } catch {
      setError(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && user) {
      load()
    }
  }, [authLoading, user])

  const addSkill = () => {
    const clean = skillInput.trim()
    if (!clean) return
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, clean])
    }
    setSkillInput('')
  }

  const removeSkill = (sk: string) => {
    setSkills((prev) => prev.filter((item) => item !== sk))
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSaveMsg('')
    setSaveErr('')
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fullName: fullName.trim(),
          specialty: specialty.trim(),
          bio: bio.trim(),
          resumeUrl: resumeUrl.trim() || null,
          skills,
          socialLinks: {
            ...(linkedin.trim() ? { linkedin: linkedin.trim() } : {}),
            ...(github.trim() ? { github: github.trim() } : {}),
          },
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSaveErr(json.error || (isAr ? 'تعذر حفظ التعديلات.' : 'Could not save changes.'))
        return
      }
      setSaveMsg(isAr ? 'تم تحديث ملفك الشخصي بنجاح.' : 'Profile updated successfully.')
      setEditing(false)
      await refreshUser().catch(() => {})
      await load()
    } catch {
      setSaveErr(isAr ? 'تعذر الاتصال بالخادم.' : 'Network error.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppLayout>
      <div className="bg-sanad-bg min-h-screen py-8 sm:py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {loading ? (
            <LoadingState label={isAr ? 'جارٍ تحميل الملف الشخصي...' : 'Loading profile...'} />
          ) : error || !profile ? (
            <ErrorState description={error || 'Unavailable'} onRetry={load} />
          ) : (
            <>
              {/* Calm Editorial Header */}
              <Card variant="outlined" padding="lg">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-start sm:items-center gap-4 min-w-0">
                    <Avatar
                      src={profile.avatar || undefined}
                      name={profile.fullName || profile.name}
                      avatarType={profile.avatarType || undefined}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <Badge variant="orange" className="mb-2">
                        <User size={12} />
                        <span>{isAr ? 'الملف الشخصي للطالب' : 'Student Profile'}</span>
                      </Badge>
                      <h1 className="heading-page break-words">
                        {profile.fullName || profile.name}
                      </h1>
                      <p className="text-xs sm:text-sm text-text-body mt-1 break-all" dir="ltr">
                        {profile.email}
                      </p>
                      <p className="text-xs text-text-muted mt-1">
                        {profile.college}
                        {user?.academicYear
                          ? ` • ${isAr ? `الفرقة ${user.academicYear}` : `Year ${user.academicYear}`}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <div className="rounded-xl bg-sanad-bg border border-sanad-silver px-4 py-3 text-center">
                      <p className="font-kufi text-xl font-extrabold text-sanad-navy tabular-nums">
                        {profile.points}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        {isAr ? 'نقاط المهارات' : 'Skill Points'}
                      </p>
                    </div>
                    <Link href="/evaluations">
                      <Button variant="secondary" size="sm" className="h-full">
                        <Award size={15} />
                        <span>{isAr ? 'سجل التقييمات' : 'Evaluations'}</span>
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>

              {/* Academic Year & Weekly Availability */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 space-y-6">
                  <AcademicYearCard />

                  <ElectiveChoice compact fallbackCourses={profile.enrolledCourses || []} />

                  {/* Prior Projects / Teams */}
                  <Card padding="md" className="space-y-3">
                    <h3 className="font-kufi text-base font-bold text-sanad-navy flex items-center gap-2">
                      <Briefcase size={17} className="text-sanad-blue" />
                      <span>{isAr ? 'الفرق والأعمال المسجلة' : 'Teams & Prior Work'}</span>
                    </h3>
                    {(!profile.teams || profile.teams.length === 0) &&
                    (!profile.priorProjects || profile.priorProjects.length === 0) ? (
                      <p className="text-xs text-text-muted">
                        {isAr ? 'لا توجد مشروعات أو فرق مسجلة بعد.' : 'No teams or projects yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {(profile.teams || []).map((t) => (
                          <div key={t.id} className="rounded-xl bg-sanad-bg p-3 text-xs">
                            <p className="font-bold text-sanad-navy">{t.name}</p>
                            {t.projectTitle && <p className="text-text-muted">{t.projectTitle}</p>}
                          </div>
                        ))}
                        {(profile.priorProjects || []).map((p) => (
                          <div key={p.id} className="rounded-xl bg-sanad-bg p-3 text-xs">
                            <p className="font-bold text-sanad-navy">{p.title}</p>
                            <p className="text-text-muted mt-0.5">{p.desc}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>

                {/* Editable Details + Availability */}
                <div className="lg:col-span-7 space-y-6">
                  <Card padding="lg">
                    <div className="flex items-center justify-between gap-3 mb-5">
                      <h2 className="font-kufi text-lg font-bold text-sanad-navy">
                        {isAr ? 'البيانات الشخصية والمهارات' : 'Personal Details & Skills'}
                      </h2>
                      {editing ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditing(false)
                            load()
                          }}
                        >
                          <X size={14} />
                          <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSaveMsg('')
                            setSaveErr('')
                            setEditing(true)
                          }}
                        >
                          <Pencil size={14} />
                          <span>{isAr ? 'تعديل' : 'Edit'}</span>
                        </Button>
                      )}
                    </div>

                    {saveErr && (
                      <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
                        <AlertCircle size={16} />
                        <span>{saveErr}</span>
                      </div>
                    )}
                    {saveMsg && (
                      <div className="mb-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
                        <CheckCircle2 size={16} />
                        <span>{saveMsg}</span>
                      </div>
                    )}

                    {!editing && (
                      <div className="space-y-4 text-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <p className="text-[11px] text-text-muted mb-0.5">{isAr ? 'الاسم الكامل' : 'Full Name'}</p>
                            <p className="font-bold text-sanad-navy">{profile.fullName || profile.name || '—'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-text-muted mb-0.5">{isAr ? 'التخصص الدقيق' : 'Specialization'}</p>
                            <p className="font-bold text-sanad-navy">{profile.specialty || '—'}</p>
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] text-text-muted mb-0.5">{isAr ? 'نبذة تعريفية' : 'Bio'}</p>
                          <p className="text-text-body whitespace-pre-line">{profile.bio || '—'}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-text-muted mb-1.5">{isAr ? 'المهارات' : 'Skills'}</p>
                          {skills.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {skills.map((sk) => (
                                <span
                                  key={sk}
                                  className="inline-flex rounded-full bg-sanad-blue-soft text-sanad-navy px-3 py-1 text-xs font-bold border border-sanad-blue/20"
                                >
                                  {sk}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-text-muted">{isAr ? 'لم تُضف مهارات بعد.' : 'No skills added yet.'}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {editing && (
                    <form onSubmit={saveProfile} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          required
                          label={isAr ? 'الاسم الكامل' : 'Full Name'}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                        />
                        <Input
                          label={isAr ? 'التخصص الدقيق' : 'Specialization'}
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                        />
                      </div>

                      <Textarea
                        label={isAr ? 'نبذة تعريفية' : 'Bio'}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                      />

                      <Input
                        dir="ltr"
                        label={isAr ? 'رابط السيرة الذاتية (CV)' : 'Resume URL'}
                        placeholder="https://..."
                        value={resumeUrl}
                        onChange={(e) => setResumeUrl(e.target.value)}
                        leftIcon={<Link2 size={15} />}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          dir="ltr"
                          label="LinkedIn"
                          placeholder="https://linkedin.com/in/..."
                          value={linkedin}
                          onChange={(e) => setLinkedin(e.target.value)}
                        />
                        <Input
                          dir="ltr"
                          label="GitHub / Portfolio"
                          placeholder="https://github.com/..."
                          value={github}
                          onChange={(e) => setGithub(e.target.value)}
                        />
                      </div>

                      {/* Skills Editor */}
                      <div className="space-y-2.5 pt-2">
                        <span className="block text-sm font-semibold text-sanad-navy">
                          {isAr ? 'المهارات' : 'Skills'}
                        </span>
                        <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                          <div className="flex-1 min-w-0">
                            <Input
                              placeholder={isAr ? 'أضف مهارة جديدة...' : 'Add a skill...'}
                              value={skillInput}
                              onChange={(e) => setSkillInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  addSkill()
                                }
                              }}
                            />
                          </div>
                          <Button type="button" variant="secondary" onClick={addSkill} className="shrink-0">
                            <Plus size={15} />
                            <span>{isAr ? 'إضافة' : 'Add'}</span>
                          </Button>
                        </div>

                        {skills.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {skills.map((sk) => (
                              <span
                                key={sk}
                                className="inline-flex items-center gap-1.5 rounded-full bg-sanad-blue-soft text-sanad-navy px-3 py-1 text-xs font-bold border border-sanad-blue/20"
                              >
                                <span>{sk}</span>
                                <button
                                  type="button"
                                  onClick={() => removeSkill(sk)}
                                  aria-label={`Remove ${sk}`}
                                  className="text-text-muted hover:text-rose-600"
                                >
                                  <X size={13} />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-2">
                        <Button type="submit" variant="primary" size="lg" isLoading={saving}>
                          <Save size={16} />
                          <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
                        </Button>
                      </div>
                    </form>
                    )}
                  </Card>

                  <AvailabilityCard />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
