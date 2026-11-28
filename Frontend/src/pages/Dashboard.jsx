import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  MessageSquare,
  Send,
} from 'lucide-react';
import { AppShell } from '../components/ui/AppShell';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { getDisplayName, getStoredUser } from '../lib/utils';

const Dashboard = () => {
  const navigate = useNavigate();
  const [initialUser] = useState(() => getStoredUser());
  const [userName] = useState(() => getDisplayName(initialUser));
  const [userId] = useState(() => initialUser?.id || null);
  const [recommendation, setRecommendation] = useState(null);
  const [topics, setTopics] = useState([]);
  const [quickDoubt, setQuickDoubt] = useState('');
  const [dashboardData, setDashboardData] = useState({
    topicsCompleted: 0,
    topicsThisWeek: 0,
    quizzesTaken: 0,
    quizzesThisWeek: 0,
    averageScore: 0,
    scoreImprovement: 0,
    currentStreak: 0,
    weeklyCadence: [],
    trackProgress: [],
  });
  const [loading, setLoading] = useState(() => Boolean(initialUser?.id));

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !userId) {
      navigate('/login');
      return;
    }

    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

    const loadTopics = async () => {
      try {
        const res = await fetch(`${API_URL}/api/quiz/topics`);
        if (res.ok) {
          const data = await res.json();
          setTopics(data.topics || []);
        }
      } catch {
        // ignore topic list fetch errors on dashboard
      }
    };
    loadTopics();

    const loadDashboard = async () => {
      try {
        setLoading(true);
        const [dashRes, recRes] = await Promise.all([
          fetch(`${API_URL}/api/dashboard/${userId}`, {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }),
          fetch(`${API_URL}/api/recommendation/${userId}`, {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          }),
        ]);

        if (dashRes.status === 401 || dashRes.status === 403) {
          navigate('/login');
          return;
        }

        if (dashRes.ok) {
          setDashboardData(await dashRes.json());
        }
        if (recRes.ok) {
          const recData = await recRes.json();
          if (recData.hasRecommendation) {
            setRecommendation(recData.recommendation);
          }
        }
      } catch (error) {
        console.error('Error loading dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [navigate, userId]);

  const handleQuickDoubtSubmit = (e) => {
    e.preventDefault();
    if (!quickDoubt.trim()) return;
    navigate('/chatbot', { state: { prompt: quickDoubt.trim() } });
  };

  const ledgerItems = [
    {
      label: 'Topics Attempted',
      value: loading ? '...' : String(dashboardData?.topicsCompleted ?? 0),
      note: `+${dashboardData?.topicsThisWeek ?? 0} this week`,
    },
    {
      label: 'Quizzes Completed',
      value: loading ? '...' : String(dashboardData?.quizzesTaken ?? 0),
      note: `+${dashboardData?.quizzesThisWeek ?? 0} this week`,
    },
    {
      label: 'Average Accuracy',
      value: loading ? '...' : `${dashboardData?.averageScore ?? 0}%`,
      note: `${dashboardData?.scoreImprovement >= 0 ? '+' : ''}${dashboardData?.scoreImprovement ?? 0}% vs prev`,
    },
    {
      label: 'Study Streak',
      value: loading ? '...' : `${dashboardData?.currentStreak ?? 0}d`,
      note: (dashboardData?.currentStreak ?? 0) > 0 ? 'Active streak' : 'Take 1 quiz today',
    },
  ];

  const weeklyCadence = dashboardData.weeklyCadence || [];
  const trackProgress = dashboardData.trackProgress || [];

  return (
    <AppShell userName={userName}>
      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-6 items-start">
        {/* ─── LEFT PRIMARY WORKSPACE ─── */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary mb-1">
                Study Desk
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
                Welcome back, {userName}.
              </h1>
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="outline" size="md" onClick={() => navigate('/progress')}>
                Analytics
              </Button>
              <Button variant="primary" size="md" onClick={() => navigate('/topics')}>
                Start Quiz
                <ArrowRight size={15} />
              </Button>
            </div>
          </div>

          <Card className="p-6 border-primary/35 bg-secondary/35">
            {recommendation ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="primary">
                    <Bot size={12} />
                    Recommended Next Move
                  </Badge>
                  <Link
                    to="/ai-tutor"
                    className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                  >
                    Full Advisor Brief
                    <ArrowUpRight size={13} />
                  </Link>
                </div>

                <div>
                  <h2 className="font-editorial text-2xl font-bold text-foreground">
                    Focus next on{' '}
                    <span className="text-primary">{recommendation.recommended_topic}</span>
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed max-w-2xl">
                    {recommendation.recommendation_reason}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <Button variant="primary" size="md" onClick={() => navigate('/topics')}>
                    Launch Recommended Quiz
                    <ArrowRight size={15} />
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() =>
                      navigate('/chatbot', {
                        state: {
                          prompt: `Give me a concise revision cheat sheet for ${recommendation.recommended_topic}`,
                        },
                      })
                    }
                  >
                    Ask Gemini About This
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <Badge variant="accent">Diagnostic Ready</Badge>
                  <h2 className="font-editorial text-xl font-bold text-foreground">
                    Take your baseline quiz to unlock adaptive routing
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Complete one 8-question sprint so the mastery engine can personalize your next step.
                  </p>
                </div>
                <Button variant="primary" size="md" className="shrink-0" onClick={() => navigate('/topics')}>
                  Choose a Topic
                  <ArrowRight size={15} />
                </Button>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
              {ledgerItems.map((item) => (
                <div key={item.label} className="p-4 sm:p-5">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                    {item.label}
                  </p>
                  <p className="font-editorial text-2xl sm:text-3xl font-bold text-foreground tabular-nums">
                    {item.value}
                  </p>
                  <p className="text-xs text-primary font-medium mt-1">{item.note}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <div className="grid md:grid-cols-2 gap-8">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Last 7 Days Accuracy</h3>
                    <p className="text-xs text-muted-foreground">Live daily quiz average</p>
                  </div>
                  <Link to="/progress" className="text-xs font-semibold text-primary hover:underline">
                    Details
                  </Link>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center h-36">
                    <div className="size-7 border-2 border-primary/25 border-t-primary rounded-full animate-spin" />
                  </div>
                ) : weeklyCadence.some((d) => d.count > 0) ? (
                  <div className="flex items-end gap-2.5 h-36 pt-2">
                    {weeklyCadence.map((item, idx) => {
                      const barColor = ['bg-brand-orange', 'bg-brand-blue', 'bg-brand-green'][idx % 3];
                      return (
                        <div key={`${item.day}-${idx}`} className="flex-1 flex flex-col items-center gap-1.5">
                          <span className="font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                            {item.count > 0 ? `${item.pct}%` : '—'}
                          </span>
                          <div className="w-full h-24 rounded-t bg-secondary flex items-end overflow-hidden">
                            <div
                              className={`w-full ${barColor} opacity-90 hover:opacity-100 transition-opacity rounded-t-xs`}
                              style={{ height: `${item.pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground">{item.day}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-36 flex items-center justify-center text-xs text-muted-foreground text-center px-4">
                    No quizzes recorded in the past 7 days yet. Take a quiz to populate your cadence!
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Recent Track Mastery</h3>
                    <p className="text-xs text-muted-foreground">Live average per subject</p>
                  </div>
                  <Link to="/topics" className="text-xs font-semibold text-primary hover:underline">
                    All Tracks
                  </Link>
                </div>

                {trackProgress.length > 0 ? (
                  <div className="space-y-3.5">
                    {trackProgress.map((course, idx) => {
                      const barColor = ['bg-brand-orange', 'bg-brand-blue', 'bg-brand-green'][idx % 3];
                      return (
                        <div key={course.id || course.label}>
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <span className="font-medium text-foreground truncate">{course.label}</span>
                            <span className="font-mono font-semibold text-muted-foreground tabular-nums">
                              {course.progress}%
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-valuenow={course.progress}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={course.label}
                            className="w-full h-2 rounded-full bg-secondary overflow-hidden"
                          >
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${course.progress}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-36 flex items-center justify-center text-xs text-muted-foreground text-center px-4">
                    Complete your first quiz to see your live track mastery bars here.
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* ─── RIGHT ACTION RAIL ─── */}
        <aside className="space-y-6">
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">Quick-Launch Quizzes</h3>
                <p className="text-xs text-muted-foreground">Jump straight into an 8-Q sprint</p>
              </div>
              <Link to="/topics" className="text-xs font-semibold text-primary hover:underline">
                Full List
              </Link>
            </div>

            <div className="divide-y divide-border">
              {(topics.length > 0 ? topics.slice(0, 6) : []).map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => navigate(`/quiz/${topic.id}`)}
                  className="w-full flex items-center justify-between px-5 min-h-[48px] py-2.5 text-left hover:bg-secondary/60 transition-colors cursor-pointer group"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                      {topic.topic_name}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {topic.question_count || 0} questions
                    </p>
                  </div>
                  <ArrowRight
                    size={15}
                    className="text-muted-foreground group-hover:text-primary shrink-0"
                  />
                </button>
              ))}
              {topics.length === 0 && (
                <div className="px-5 py-6 text-xs text-muted-foreground">
                  Browse the Practice tab to load available CS topics.
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-foreground">Ask Gemini AI Tutor</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Type a CS question below to start a context-aware tutoring session using your real quiz progress.
            </p>
            <form onSubmit={handleQuickDoubtSubmit} className="space-y-2.5">
              <label htmlFor="dashboard-doubt-input" className="sr-only">
                Ask a study question
              </label>
              <textarea
                id="dashboard-doubt-input"
                rows={3}
                value={quickDoubt}
                onChange={(e) => setQuickDoubt(e.target.value)}
                placeholder="e.g. Explain Dijkstra's algorithm vs Bellman-Ford..."
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full"
                disabled={!quickDoubt.trim()}
              >
                <Send size={14} />
                Open in Doubt Chat
              </Button>
            </form>
          </Card>
        </aside>
      </div>
    </AppShell>
  );
};

export default Dashboard;
