import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  Filter,
  Sparkles,
} from 'lucide-react';
import { formatDateTime, getAuthToken } from '../lib/api';
import { ActivityEvent, ActivityEventType, ClassGroup, User } from '../types';

interface LiveActivityFeedProps {
  initialEvents: ActivityEvent[];
  classes: ClassGroup[];
  students: User[];
  onNavigateToTarget: (event: ActivityEvent) => void;
  accentPrimary?: string;
  accentSecondary?: string;
}

const EVENT_TYPE_LABEL: Record<ActivityEventType, string> = {
  pre_class_completed: 'Pre-Class Completed',
  post_class_submitted: 'Assignment Submitted',
  ai_feedback_generated: 'AI Feedback Generated',
  ai_feedback_released: 'Feedback Released',
};

const ASSIGNMENT_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All Activity Types' },
  { value: 'pre_class', label: 'Pre-Class Exercises' },
  { value: 'speaking', label: 'Speaking' },
  { value: 'writing', label: 'Writing' },
  { value: 'reading', label: 'Reading' },
  { value: 'listening', label: 'Listening' },
  { value: 'vocabulary', label: 'Vocabulary' },
  { value: 'grammar', label: 'Grammar' },
  { value: 'project', label: 'Project' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'multimedia', label: 'Multimedia' },
];

export const LiveActivityFeed: React.FC<LiveActivityFeedProps> = ({
  initialEvents,
  classes,
  students,
  onNavigateToTarget,
  accentPrimary = '#122B56',
  accentSecondary = '#0284C7',
}) => {
  const [events, setEvents] = useState<ActivityEvent[]>(initialEvents);
  const [streamState, setStreamState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  useEffect(() => {
    setEvents((prev) => {
      const merged = new Map<string, ActivityEvent>();
      for (const ev of prev) merged.set(ev.id, ev);
      for (const ev of initialEvents) merged.set(ev.id, ev);
      return Array.from(merged.values())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 120);
    });
  }, [initialEvents]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setStreamState('reconnecting');
      return;
    }

    let cancelled = false;
    let reconnectAttempt = 0;
    let retryTimer: number | null = null;
    let activeController: AbortController | null = null;

    const connect = async () => {
      if (cancelled) return;
      setStreamState(reconnectAttempt === 0 ? 'connecting' : 'reconnecting');
      activeController = new AbortController();

      try {
        const res = await fetch('/api/activity/stream', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
          },
          signal: activeController.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Stream status ${res.status}`);
        }

        reconnectAttempt = 0;
        if (!cancelled) {
          setStreamState('connected');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() || '';

          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(':')) continue;
            const lines = frame.split(/\r?\n/);
            let eventName = 'message';
            const dataLines: string[] = [];

            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }

            if (eventName === 'activity' && dataLines.length > 0) {
              try {
                const parsed = JSON.parse(dataLines.join('\n')) as ActivityEvent;
                if (parsed && parsed.id) {
                  setEvents((prev) => {
                    if (prev.some((e) => e.id === parsed.id)) return prev;
                    return [parsed, ...prev].slice(0, 120);
                  });
                }
              } catch {
                // Ignore malformed SSE payload
              }
            }
          }
        }
      } catch {
        // Reconnect below unless unmounted
      }

      if (!cancelled) {
        setStreamState('reconnecting');
        const delayMs = Math.min(15000, 1500 * Math.pow(2, reconnectAttempt));
        reconnectAttempt += 1;
        retryTimer = window.setTimeout(connect, delayMs);
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (activeController) activeController.abort();
    };
  }, []);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (classFilter !== 'all' && ev.classId !== classFilter) return false;
      if (studentFilter !== 'all' && ev.studentUserId !== studentFilter) return false;
      if (typeFilter !== 'all' && ev.assignmentType !== typeFilter) return false;
      return true;
    });
  }, [events, classFilter, studentFilter, typeFilter]);

  const renderEventBadge = (eventType: ActivityEventType) => {
    if (eventType === 'pre_class_completed') {
      return (
        <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 shrink-0">
          <BookOpen className="w-5 h-5" style={{ color: accentSecondary }} />
        </div>
      );
    }
    if (eventType === 'post_class_submitted') {
      return (
        <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 shrink-0">
          <FileCheck2 className="w-5 h-5" style={{ color: accentPrimary }} />
        </div>
      );
    }
    if (eventType === 'ai_feedback_generated') {
      return (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 shrink-0">
          <Sparkles className="w-5 h-5 text-amber-600" />
        </div>
      );
    }
    return (
      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 shrink-0">
        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
      </div>
    );
  };

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-50 border border-sky-200">
              <Activity className="w-5 h-5" style={{ color: accentSecondary }} />
            </div>
            <h2 className="font-display text-xl font-bold" style={{ color: accentPrimary }}>
              Live Activity Feed
            </h2>
            <span
              className={`text-sm font-semibold tabular-nums ${
                streamState === 'connected'
                  ? 'text-emerald-700'
                  : streamState === 'connecting'
                  ? 'text-slate-600'
                  : 'text-amber-700'
              }`}
            >
              · {streamState === 'connected' ? 'Live' : streamState === 'connecting' ? 'Connecting...' : 'Reconnecting...'}
            </span>
          </div>
          <p className="text-[15px] text-slate-600">
            Real-time stream of pre-class completions, assignment submissions, and AI feedback updates.
          </p>
        </div>

        <span className="text-sm font-mono-tabular font-medium text-slate-600">
          Showing {filteredEvents.length} of {events.length} updates
        </span>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 p-4 rounded-xl bg-sky-50/60 border border-sky-200/70">
        <div className="flex items-center gap-2.5">
          <Filter className="w-4 h-4 text-slate-500 shrink-0" />
          <select
            aria-label="Filter activity by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 font-medium"
          >
            <option value="all">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            aria-label="Filter activity by student"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 font-medium"
          >
            <option value="all">All Students</option>
            {students.map((stu) => (
              <option key={stu.id} value={stu.id}>
                {stu.name} {stu.studentId ? `(${stu.studentId})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            aria-label="Filter activity by assignment type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 font-medium"
          >
            {ASSIGNMENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Activity Stream List */}
      {filteredEvents.length === 0 ? (
        <div className="py-10 text-center space-y-1.5">
          <p className="text-base font-bold" style={{ color: accentPrimary }}>
            No matching activity yet
          </p>
          <p className="text-[15px] text-slate-600">
            Student pre-class completions, submissions, and AI analyses will appear here immediately.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[28rem] overflow-y-auto pr-1">
          {filteredEvents.slice(0, 30).map((ev) => (
            <div
              key={ev.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 px-2 rounded-xl transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                {renderEventBadge(ev.eventType)}
                <div className="min-w-0 space-y-1">
                  <p className="text-sm text-slate-600 tabular-nums">
                    {EVENT_TYPE_LABEL[ev.eventType]} · {ev.className} ·{' '}
                    <span className="capitalize">{ev.assignmentType.replace('_', '-')}</span> ·{' '}
                    {formatDateTime(ev.createdAt)}
                  </p>
                  <p className="text-base font-bold truncate" style={{ color: accentPrimary }}>
                    {ev.summary} — <span className="font-medium text-slate-700">{ev.targetTitle}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                {ev.scoreDisplay && (
                  <span className="text-sm font-mono-tabular font-bold text-slate-800">
                    {ev.scoreDisplay}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onNavigateToTarget(ev)}
                  className="px-3.5 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white hover:bg-sky-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                  style={{ color: accentPrimary }}
                >
                  <span>Inspect</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
