import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, ArrowRight, RefreshCw, AlertCircle, Compass } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { getDisplayName, getStoredUser } from '../lib/utils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const quickPrompts = [
  'Explain my weakest topic in simple words',
  'Give me a 3-day revision plan',
  'Suggest the best topic to study next',
  'Test me with 5 rapid-fire questions',
];

const AITutor = () => {
  const navigate = useNavigate();
  const [storedUser] = useState(() => getStoredUser());
  const [userName] = useState(() => getDisplayName(storedUser));
  const [userId] = useState(() => storedUser?.id || null);
  const [loading, setLoading] = useState(() => Boolean(storedUser?.id));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [recommendation, setRecommendation] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userdata = localStorage.getItem('user');
    if (!token || !userdata) {
      navigate('/login');
    }
  }, [navigate]);

  const loadRecommendation = async () => {
    if (!userId) return;
    const token = localStorage.getItem('token');
    const response = await fetch(`${API_URL}/api/recommendation/${userId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to load AI Advisor recommendation');
    }
    return data;
  };

  useEffect(() => {
    if (!userId) return;
    let active = true;

    (async () => {
      try {
        const data = await loadRecommendation();
        if (active) {
          setError('');
          setRecommendation(data);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Network error while loading AI Advisor');
          setRecommendation(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleRefresh = async () => {
    if (!userId) return;
    try {
      setRefreshing(true);
      setError('');
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/recommendation/${userId}/refresh`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to refresh recommendation');
      }
      setRecommendation(data);
    } catch (err) {
      setError(err.message || 'Network error while refreshing recommendation');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AppShell userName={userName}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary mb-1">
            ML Study Routing
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
            Advisor Brief for {userName}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Powered by our Random Forest classifier trained on quiz score, pacing, and topic order.
          </p>
        </div>

        <Button
          variant="outline"
          size="md"
          onClick={handleRefresh}
          disabled={refreshing}
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh Recommendation'}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-destructive"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] items-start">
        {/* Left: Primary ML Recommendation + Decision Thresholds */}
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3 mb-5">
              <Badge variant="primary">
                <Bot size={12} />
                Current Recommendation
              </Badge>
              <span className="font-mono text-[11px] text-muted-foreground">
                RandomForestClassifier
              </span>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-32">
                <div className="size-8 border-2 border-primary/25 border-t-primary rounded-full animate-spin" />
              </div>
            ) : recommendation?.hasRecommendation ? (
              <div className="space-y-5">
                <div className="rounded-xl border border-primary/30 bg-primary/8 p-5">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-primary mb-1.5 font-semibold">
                    Study Next
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
                    {recommendation.recommendation.recommended_topic}
                  </h2>
                  <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
                    {recommendation.recommendation.recommendation_reason}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button variant="primary" size="md" onClick={() => navigate('/topics')}>
                    Start Recommended Quiz
                    <ArrowRight size={15} />
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() =>
                      navigate('/chatbot', {
                        state: {
                          prompt: `Create a focused study guide for ${recommendation.recommendation.recommended_topic}`,
                        },
                      })
                    }
                  >
                    Generate Study Guide
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="font-editorial text-xl font-bold text-foreground">
                  No quiz baseline recorded yet
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Complete one topic quiz so the ML model can evaluate your performance and generate a personalized recommendation.
                </p>
                <Button variant="primary" size="md" onClick={() => navigate('/topics')}>
                  Choose First Topic
                  <ArrowRight size={15} />
                </Button>
              </div>
            )}
          </Card>

          {/* Transparent Model Thresholds */}
          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center gap-2">
              <Compass size={16} className="text-accent" />
              <h3 className="text-sm font-bold text-foreground">How Routing Decisions Work</h3>
            </div>
            <div className="divide-y divide-border text-sm">
              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="font-mono text-xs font-bold text-destructive">Score &lt; 50%</span>
                <span className="text-muted-foreground text-right">
                  Revisit the same topic to reinforce core concepts
                </span>
              </div>
              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="font-mono text-xs font-bold text-warning">Score 50–80%</span>
                <span className="text-muted-foreground text-right">
                  Advance sequentially to the next CS subject
                </span>
              </div>
              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="font-mono text-xs font-bold text-success">Score &gt; 80%</span>
                <span className="text-muted-foreground text-right">
                  Accelerate forward by skipping two modules
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Quick Prompts into Doubt Chat */}
        <Card className="p-6">
          <h2 className="text-base font-bold text-foreground mb-1">
            Launch a Gemini Session
          </h2>
          <p className="text-xs text-muted-foreground mb-4">
            Click any prompt below to open it directly in Doubt Chat.
          </p>
          <div className="space-y-2.5">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => navigate('/chatbot', { state: { prompt } })}
                className="w-full min-h-[48px] text-left px-4 py-3 rounded-xl border border-border bg-background hover:border-primary/45 hover:bg-secondary/50 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
              >
                <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                  {prompt}
                </span>
                <ArrowRight
                  size={15}
                  className="text-muted-foreground group-hover:text-primary shrink-0"
                />
              </button>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
};

export default AITutor;
