import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Minus,
  Target,
  Clock,
  Zap,
  Award,
  Calendar,
  CheckCircle,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { AppShell } from '../components/ui/AppShell';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { getDisplayName, getStoredUser } from '../lib/utils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const fetchJSON = async (path, token) => {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (!res.ok) throw new Error(res.statusText);
    return await res.json();
  } catch {
    return null;
  }
};

const Shimmer = ({ className = '' }) => (
  <div className={`animate-pulse rounded-xl bg-secondary ${className}`} />
);

const ActivityHeatmap = ({ data = [] }) => {
  const cells = useMemo(() => {
    const map = {};
    data.forEach((d) => {
      map[d.date?.split('T')[0]] = Number(d.quiz_count);
    });

    const result = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${year}-${month}-${day}`;
      result.push({ date: key, count: map[key] || 0, day: d.getDay() });
    }
    return result;
  }, [data]);

  const getCellClass = (count) => {
    if (count === 0) return 'bg-secondary border border-border';
    if (count === 1) return 'bg-primary/25';
    if (count === 2) return 'bg-primary/50';
    if (count <= 4) return 'bg-primary/75';
    return 'bg-primary';
  };

  const dayLabels = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
  const totalQuizzes = cells.reduce((s, c) => s + c.count, 0);
  const activeDays = cells.filter((c) => c.count > 0).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-foreground">30-Day Consistency</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Daily quiz submissions</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="font-editorial text-xl font-bold text-foreground tabular-nums">
              {totalQuizzes}
            </p>
            <p className="font-mono text-[10px] uppercase text-muted-foreground">Quizzes</p>
          </div>
          <div className="text-right">
            <p className="font-editorial text-xl font-bold text-primary tabular-nums">
              {activeDays}
            </p>
            <p className="font-mono text-[10px] uppercase text-muted-foreground">Active days</p>
          </div>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <div className="flex flex-col gap-[4px] mr-1 pt-0.5">
          {dayLabels.map((label, i) => (
            <span
              key={i}
              className="font-mono text-[9px] text-muted-foreground h-[18px] leading-[18px]"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="flex gap-[4px] flex-1">
          {Array.from({ length: Math.ceil(cells.length / 7) }, (_, weekIdx) => (
            <div key={weekIdx} className="flex flex-col gap-[4px]">
              {cells.slice(weekIdx * 7, weekIdx * 7 + 7).map((cell, dayIdx) => (
                <div
                  key={dayIdx}
                  title={`${cell.count} quiz${cell.count !== 1 ? 'zes' : ''} on ${cell.date}`}
                  className={`size-[18px] rounded-[4px] ${getCellClass(cell.count)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5 mt-3 justify-end">
        <span className="font-mono text-[10px] text-muted-foreground">Less</span>
        {[0, 1, 2, 3, 5].map((v, i) => (
          <div key={i} className={`size-3 rounded-[2px] ${getCellClass(v)}`} />
        ))}
        <span className="font-mono text-[10px] text-muted-foreground">More</span>
      </div>
    </div>
  );
};

const SkillBars = ({ skills = [] }) => {
  const getGrade = (score) => {
    if (score >= 90) return { label: 'A+', variant: 'success' };
    if (score >= 80) return { label: 'A', variant: 'success' };
    if (score >= 70) return { label: 'B', variant: 'accent' };
    if (score >= 60) return { label: 'C', variant: 'warning' };
    return { label: 'D', variant: 'destructive' };
  };

  if (!skills.length) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <Target size={36} className="mb-3 opacity-35" />
        <p className="text-sm font-medium text-foreground">No skills data yet</p>
        <p className="text-xs mt-1">Complete quizzes to populate your skill profile.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {skills.slice(0, 8).map((skill, i) => {
        const score = Number(skill.avg_score);
        const grade = getGrade(score);
        const barColor =
          score >= 70 ? 'bg-success' : score >= 50 ? 'bg-warning' : 'bg-destructive';

        return (
          <div key={i}>
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold text-foreground truncate">
                  {skill.topic_name}
                </span>
                <Badge variant={grade.variant}>{grade.label}</Badge>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-mono text-[11px] text-muted-foreground">
                  {skill.attempts} attempt{skill.attempts !== 1 ? 's' : ''}
                </span>
                <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                  {skill.avg_score}%
                </span>
              </div>
            </div>
            <div
              role="progressbar"
              aria-valuenow={score}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${skill.topic_name} average score`}
              className="h-2 rounded-full bg-secondary overflow-hidden"
            >
              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${score}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Sparkline = ({ data = [], width = 110, height = 30 }) => {
  if (data.length < 2) return null;
  const values = data.map((d) => Number(d.percentage));
  const min = Math.min(...values);
  const max = Math.max(...values, min + 1);
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - min) / (max - min)) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(' ');

  const lastVal = values[values.length - 1];
  const firstVal = values[0];
  const isUp = lastVal >= firstVal;
  const strokeColor = isUp ? 'var(--color-success)' : 'var(--color-destructive)';

  return (
    <svg width={width} height={height} className="overflow-visible" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={width}
        cy={height - ((lastVal - min) / (max - min)) * (height - 4) - 2}
        r="3"
        fill={strokeColor}
      />
    </svg>
  );
};

const TimelineEvent = ({ event, isLast }) => {
  const pct = Number(event.percentage || 0);
  const isGood = pct >= 70;
  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const s = Number(seconds);
    if (s < 60) return `${s}s`;
    return `${Math.floor(s / 60)}m ${s % 60}s`;
  };

  return (
    <div className="flex gap-3.5">
      <div className="flex flex-col items-center">
        <div
          className={`size-9 rounded-lg flex items-center justify-center shrink-0 border ${
            isGood
              ? 'bg-success/10 border-success/25 text-success'
              : 'bg-warning/15 border-warning/30 text-warning'
          }`}
        >
          {isGood ? <CheckCircle size={16} /> : <Target size={16} />}
        </div>
        {!isLast && <div className="w-px flex-1 bg-border min-h-[20px]" />}
      </div>

      <div className="pb-4 flex-1 min-w-0">
        <div className="rounded-xl border border-border bg-background p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-foreground truncate">{event.topic_name}</h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                {new Date(event.created_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <span
              className={`font-editorial text-lg font-bold tabular-nums shrink-0 ${
                isGood ? 'text-success' : 'text-warning'
              }`}
            >
              {pct}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 mt-2.5 pt-2.5 border-t border-border text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle size={12} className="text-success" />
              {event.correct_answers}/{event.total_questions} correct
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock size={12} />
              {formatTime(event.time_taken)}
            </span>
            {event.score && (
              <span className="inline-flex items-center gap-1.5">
                <Award size={12} className="text-primary" />
                {event.score} pts
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const MyProgress = () => {
  const navigate = useNavigate();
  const [initialUser] = useState(() => getStoredUser());
  const [userName] = useState(() => getDisplayName(initialUser));
  const [userId] = useState(() => initialUser?.id || null);
  const [loading, setLoading] = useState(() => Boolean(initialUser?.id));

  const [skills, setSkills] = useState([]);
  const [heatmap, setHeatmap] = useState([]);
  const [weekly, setWeekly] = useState(null);
  const [journey, setJourney] = useState([]);
  const [timeline, setTimeline] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !userId) {
      navigate('/login');
      return;
    }

    const load = async () => {
      const [skillsRes, heatmapRes, weeklyRes, journeyRes, timelineRes] =
        await Promise.all([
          fetchJSON(`/api/myprogress/skill-reader/${userId}`, token),
          fetchJSON(`/api/myprogress/heatmap/${userId}`, token),
          fetchJSON(`/api/myprogress/weekly-comparison/${userId}`, token),
          fetchJSON(`/api/myprogress/topic-journey/${userId}`, token),
          fetchJSON(`/api/myprogress/timeline/${userId}`, token),
        ]);

      if (skillsRes?.skills) setSkills(skillsRes.skills);
      if (heatmapRes?.heatmap) setHeatmap(heatmapRes.heatmap);
      if (weeklyRes) setWeekly(weeklyRes);
      if (journeyRes?.journey) setJourney(journeyRes.journey);
      if (timelineRes?.timeline) setTimeline(timelineRes.timeline);

      setLoading(false);
    };

    load();
  }, [navigate, userId]);

  const weeklyStats = useMemo(() => {
    if (!weekly) return null;
    const tw = weekly.thisweek || {};
    const lw = weekly.lastweek || {};

    const calcChange = (curr, prev) => {
      if (!prev) return curr > 0 ? 100 : 0;
      return prev === 0 ? (curr > 0 ? 100 : 0) : Math.round(((curr - prev) / prev) * 100);
    };

    return [
      {
        label: 'Quizzes Taken',
        value: tw.quizzes_taken || 0,
        prev: lw.quizzes_taken || 0,
        change: calcChange(tw.quizzes_taken, lw.quizzes_taken),
      },
      {
        label: 'Avg Score',
        value: `${tw.avg_score || 0}%`,
        prev: `${lw.avg_score || 0}%`,
        change: calcChange(tw.avg_score, lw.avg_score),
      },
      {
        label: 'Study Time',
        value: `${Math.round((tw.total_time || 0) / 60)}m`,
        prev: `${Math.round((lw.total_time || 0) / 60)}m`,
        change: calcChange(tw.total_time, lw.total_time),
      },
      {
        label: 'Productivity',
        value:
          tw.quizzes_taken > 0
            ? `${Math.round(((tw.avg_score || 0) * (tw.quizzes_taken || 1)) / 100)}`
            : '0',
        prev: '-',
        change:
          (tw.avg_score || 0) > (lw.avg_score || 0)
            ? Math.round((tw.avg_score || 0) - (lw.avg_score || 0))
            : -Math.round((lw.avg_score || 0) - (tw.avg_score || 0)),
      },
    ];
  }, [weekly]);

  return (
    <AppShell userName={userName}>
      {loading ? (
        <div className="space-y-6">
          <div>
            <Shimmer className="h-8 w-64 mb-2" />
            <Shimmer className="h-4 w-80" />
          </div>
          <Shimmer className="h-28" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Shimmer className="h-72" />
            <Shimmer className="h-72" />
          </div>
          <Shimmer className="h-80" />
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary mb-1">
              Diagnostic Telemetry
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
              Progress &amp; Skill Report
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Week-over-week comparison, topic mastery bands, and quiz history.
            </p>
          </div>

          {/* Unified Weekly Ledger */}
          <Card className="overflow-hidden">
            {weeklyStats ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-border">
                {weeklyStats.map((stat, i) => {
                  const isUp = stat.change > 0;
                  const isNeutral = stat.change === 0;
                  return (
                    <div key={i} className="p-5">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {stat.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold ${
                            isNeutral
                              ? 'text-muted-foreground'
                              : isUp
                              ? 'text-success'
                              : 'text-destructive'
                          }`}
                        >
                          {isNeutral ? (
                            <Minus size={12} />
                          ) : isUp ? (
                            <ArrowUpRight size={12} />
                          ) : (
                            <ArrowDownRight size={12} />
                          )}
                          {Math.abs(stat.change)}%
                        </span>
                      </div>
                      <p className="font-editorial text-3xl font-bold text-foreground tabular-nums">
                        {stat.value}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground mt-1">
                        Last week: {stat.prev}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center text-sm text-muted-foreground">
                No weekly comparison data available yet.
              </div>
            )}
          </Card>

          {/* Skills + Heatmap */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-6">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <BarChart3 size={18} className="text-primary" />
                  <h2 className="text-base font-bold text-foreground">Skill Breakdown</h2>
                </div>
                {skills.length > 0 && <Badge variant="outline">{skills.length} topics</Badge>}
              </div>
              <SkillBars skills={skills} />
            </Card>

            <Card className="p-6">
              <ActivityHeatmap data={heatmap} />
            </Card>
          </div>

          {/* Topic Journey + Recent Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-6">
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-5">
                <Zap size={18} className="text-warning" />
                <h2 className="text-base font-bold text-foreground">Topic Score Trends</h2>
              </div>

              {journey.length > 0 ? (
                <div className="space-y-3">
                  {journey.map((topic, i) => {
                    const attempts = topic.attempts || [];
                    const latest = attempts[attempts.length - 1];
                    const first = attempts[0];
                    const improvement =
                      attempts.length >= 2
                        ? Number(latest.percentage) - Number(first.percentage)
                        : 0;

                    return (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold text-foreground truncate">
                            {topic.topic}
                          </h3>
                          <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
                            {attempts.length} attempt{attempts.length !== 1 ? 's' : ''}
                            {improvement !== 0 && (
                              <span
                                className={`ml-2 font-semibold ${
                                  improvement > 0 ? 'text-success' : 'text-destructive'
                                }`}
                              >
                                {improvement > 0 ? '+' : ''}
                                {improvement}%
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <Sparkline data={attempts} width={84} height={26} />
                          <span className="font-editorial text-lg font-bold text-foreground tabular-nums w-12 text-right">
                            {latest?.percentage || 0}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Take multiple quizzes in a topic to generate trend sparklines.
                </div>
              )}
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <Calendar size={18} className="text-accent" />
                  <h2 className="text-base font-bold text-foreground">Recent Activity</h2>
                </div>
                {timeline.length > 0 && <Badge variant="accent">{timeline.length} entries</Badge>}
              </div>

              {timeline.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <Calendar size={34} className="mb-2.5 opacity-30" />
                  <p className="text-sm font-medium text-foreground">No activity yet</p>
                  <p className="text-xs mt-1">Start taking quizzes to populate your log.</p>
                </div>
              ) : (
                <div className="max-h-[460px] overflow-y-auto pr-1">
                  {timeline.map((event, i) => (
                    <TimelineEvent
                      key={event.id || i}
                      event={event}
                      isLast={i === timeline.length - 1}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
};

export default MyProgress;
