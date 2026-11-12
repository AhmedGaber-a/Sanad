// src/components/practical/TeamTaskTracker.tsx
'use client';
import React, { useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2, Calendar, User, Sparkles, CheckSquare } from 'lucide-react';
import { useLanguage } from '@/lib/context/LanguageContext';
import { Button } from '@/components/ui/Button';

export interface TaskItem {
  id: string;
  title: string;
  phase?: string;
  assignedTo?: string;
  isCompleted: boolean;
  dueDate?: string;
}

interface TeamTaskTrackerProps {
  teamName: string;
  members: Array<{ name: string; role: string }>;
  phases: string[];
}

export function TeamTaskTracker({ teamName, members, phases }: TeamTaskTrackerProps) {
  const { lang } = useLanguage();

  const [tasks, setTasks] = useState<TaskItem[]>([
    {
      id: '1',
      title: lang === 'ar' ? 'تحديد المتطلبات ودراسة حالة المشروع' : 'Requirements & Feasibility Study',
      phase: phases[0] || 'Planning',
      assignedTo: members[0]?.name || 'Team Lead',
      isCompleted: true,
    },
    {
      id: '2',
      title: lang === 'ar' ? 'تصميم بنية البيانات ونموذج الـ ERD' : 'Data Architecture & ERD Diagram',
      phase: phases[1] || 'Architecture',
      assignedTo: members[1]?.name || 'Backend Lead',
      isCompleted: true,
    },
    {
      id: '3',
      title: lang === 'ar' ? 'بناء وتجربة الواجهات البرمجية وتكامل النظام' : 'API Implementation & Integration',
      phase: phases[2] || 'Execution',
      assignedTo: members[0]?.name || 'Lead Dev',
      isCompleted: false,
    },
    {
      id: '4',
      title: lang === 'ar' ? 'إعداد ملف العرض والمخرجات النهائية للمناقشة' : 'Final Deliverables & Defense Slides',
      phase: phases[3] || 'Final Defense',
      assignedTo: members[0]?.name || 'Team',
      isCompleted: false,
    },
  ]);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [selectedPhase, setSelectedPhase] = useState(phases[0] || 'General');
  const [selectedAssignee, setSelectedAssignee] = useState(members[0]?.name || '');

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isCompleted: !t.isCompleted } : t))
    );
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const newTask: TaskItem = {
      id: String(Date.now()),
      title: newTaskTitle.trim(),
      phase: selectedPhase,
      assignedTo: selectedAssignee,
      isCompleted: false,
    };

    setTasks((prev) => [...prev, newTask]);
    setNewTaskTitle('');
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const progressPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Progress Overview Card */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <span className="text-xs font-bold text-brand-orange uppercase tracking-wider">
              {lang === 'ar' ? 'خطة عمل الفريق' : 'Team Milestones'}
            </span>
            <h3 className="text-xl font-black text-text-primary mt-0.5">
              {lang === 'ar' ? `متابعة إنجاز مهام ${teamName}` : `${teamName} Task Progress`}
            </h3>
          </div>
          <div className="text-end">
            <span className="text-2xl font-black text-brand-orange font-mono">
              {progressPercent}%
            </span>
            <p className="text-xs text-text-muted">
              {completedCount} / {tasks.length} {lang === 'ar' ? 'مهام منجزة' : 'tasks completed'}
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
          <div
            className="bg-gradient-to-r from-brand-orange to-amber-500 h-full rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Add Task Form */}
      <form onSubmit={addTask} className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
        <h4 className="text-sm font-bold text-text-primary mb-3 flex items-center gap-2">
          <Plus size={16} className="text-brand-orange" />
          <span>{lang === 'ar' ? 'إضافة مهمة جديدة لمراحل المشروع' : 'Add New Milestone Task'}</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            placeholder={lang === 'ar' ? 'عنوان المهمة أو المخرج المطلوب...' : 'Task title or deliverable...'}
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            className="sm:col-span-6 px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-orange"
          />

          <select
            value={selectedPhase}
            onChange={(e) => setSelectedPhase(e.target.value)}
            className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-orange bg-white"
          >
            {phases.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={selectedAssignee}
            onChange={(e) => setSelectedAssignee(e.target.value)}
            className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-orange bg-white"
          >
            {members.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>

          <Button type="submit" variant="primary" size="sm" className="sm:col-span-1 rounded-xl font-bold">
            <Plus size={16} />
          </Button>
        </div>
      </form>

      {/* Tasks List */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-3">
        <h4 className="text-sm font-bold text-text-primary mb-2 flex items-center gap-2">
          <CheckSquare size={16} className="text-teal-600" />
          <span>{lang === 'ar' ? 'قائمة المهام والمخرجات' : 'Milestones Checklist'}</span>
        </h4>

        {tasks.length === 0 ? (
          <p className="text-xs text-text-muted text-center py-6">
            {lang === 'ar' ? 'لا توجد مهام مسجلة حالياً.' : 'No tasks assigned yet.'}
          </p>
        ) : (
          tasks.map((task) => (
            <div
              key={task.id}
              onClick={() => toggleTask(task.id)}
              className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${
                task.isCompleted
                  ? 'bg-gray-50/80 border-gray-100 text-gray-400'
                  : 'bg-white border-gray-100 hover:border-orange-200 hover:shadow-sm text-text-primary'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  aria-label={task.isCompleted ? 'Mark as incomplete' : 'Mark as complete'}
                  className={`p-1 rounded-lg transition-colors ${
                    task.isCompleted ? 'text-emerald-500' : 'text-gray-300 hover:text-brand-orange'
                  }`}
                >
                  {task.isCompleted ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                </button>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold truncate ${
                      task.isCompleted ? 'line-through text-gray-400' : 'text-text-primary'
                    }`}
                  >
                    {task.title}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {task.phase && (
                      <span className="text-[10px] bg-orange-50 text-brand-orange font-semibold px-2 py-0.5 rounded-full">
                        {task.phase}
                      </span>
                    )}
                    {task.assignedTo && (
                      <span className="text-[10px] text-gray-400 flex items-center gap-1">
                        <User size={11} /> {task.assignedTo}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteTask(task.id);
                }}
                className="text-gray-300 hover:text-rose-500 p-2 rounded-xl hover:bg-rose-50 transition-colors"
                title="حذف المهمة"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
