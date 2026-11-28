import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  XCircle,
  MessageSquare,
  Radio,
  RotateCcw,
} from 'lucide-react';
import { AppShell } from '../components/ui/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { getDisplayName, getStoredUser } from '../lib/utils';

const QuizPage = () => {
  const { topicId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const sourceParam = searchParams.get('source') || 'live';
  const difficultyParam = searchParams.get('difficulty') || 'all';
  const amountParam = Number(searchParams.get('amount')) || 8;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [topicName, setTopicName] = useState('Topic Quiz');
  const [quizSessionId, setQuizSessionId] = useState(null);
  const [providerLabel, setProviderLabel] = useState('Live CS Question API');
  const [quizData, setQuizData] = useState([]);
  const [answers, setAnswers] = useState({});
  const [totalDuration, setTotalDuration] = useState(600);
  const [timeLeft, setTimeLeft] = useState(600);
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [userName] = useState(() => getDisplayName(getStoredUser()));

  const submitQuiz = useCallback(async () => {
    if (submitted || submitting || quizData.length === 0) return;

    const token = localStorage.getItem('token');
    const user = getStoredUser();

    if (!token || !user?.id) {
      alert('Please sign in to submit and save your quiz score.');
      navigate('/login');
      return;
    }

    try {
      setSubmitting(true);
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

      const answersArray = quizData.map((q) => ({
        questionId: q.question_id || q.id,
        selectedAnswer: answers[q.question_id || q.id] || null,
      }));

      const response = await fetch(`${API_URL}/api/quiz/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: user.id,
          topicId: Number(topicId),
          quizSessionId,
          answers: answersArray,
          timeTaken: Math.max(1, totalDuration - timeLeft),
        }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        alert('Your session expired. Please sign in again.');
        navigate('/login');
        return;
      }

      if (response.ok) {
        setResults(data);
        setSubmitted(true);
      } else {
        alert(data.error || 'Failed to submit quiz');
      }
    } catch (error) {
      console.error('Error submitting quiz:', error);
      alert('Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  }, [answers, navigate, quizData, quizSessionId, submitted, submitting, timeLeft, topicId, totalDuration]);

  useEffect(() => {
    const fetchQuizQuestions = async () => {
      try {
        setLoading(true);
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
        const qs = new URLSearchParams({
          source: sourceParam,
          difficulty: difficultyParam,
          amount: String(amountParam),
        });
        const response = await fetch(`${API_URL}/api/quiz/start/${topicId}?${qs.toString()}`);
        const data = await response.json();

        if (response.ok) {
          const loadedQuestions = data.questions || data;
          const durationSecs = Math.max(300, loadedQuestions.length * 75);
          setQuizData(loadedQuestions);
          setQuizSessionId(data.quizSessionId || null);
          setProviderLabel(data.providerLabel || 'Live CS Question API');
          if (data.topicName) setTopicName(data.topicName);
          setAnswers({});
          setSubmitted(false);
          setResults(null);
          setCurrentQuestion(0);
          setTotalDuration(durationSecs);
          setTimeLeft(durationSecs);
        } else {
          alert(data.error || 'Failed to load quiz');
          navigate('/topics');
        }
      } catch (error) {
        console.error('Error fetching quiz:', error);
        alert('Failed to load quiz');
        navigate('/topics');
      } finally {
        setLoading(false);
      }
    };

    fetchQuizQuestions();
  }, [topicId, sourceParam, difficultyParam, amountParam, reloadNonce, navigate]);

  useEffect(() => {
    if (loading || submitted) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          submitQuiz();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, submitted, submitQuiz]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAnswerSelect = (questionId, selectedAnswer) => {
    if (submitted) return;
    setAnswers({ ...answers, [questionId]: selectedAnswer });
  };

  const handleSubmit = () => {
    if (Object.keys(answers).length !== quizData.length) {
      alert('Please answer all questions.');
      return;
    }
    submitQuiz();
  };

  const handleAskAIWhy = (item) => {
    const prompt = [
      `Help me understand this ${topicName} question:`,
      `Question: "${item.questionText}"`,
      `My answer: "${item.userAnswer || 'Not answered'}"`,
      `Correct answer: "${item.correctAnswer}"`,
      item.explanation ? `Stored note: "${item.explanation}"` : '',
      'Explain clearly why the correct answer works and why my choice was incorrect.',
    ]
      .filter(Boolean)
      .join('\n');

    navigate('/chatbot', { state: { prompt } });
  };

  const currentQ = quizData[currentQuestion];
  const qId = currentQ?.question_id || currentQ?.id;
  const options = currentQ
    ? [
        currentQ.option_a || currentQ.option1,
        currentQ.option_b || currentQ.option2,
        currentQ.option_c || currentQ.option3,
        currentQ.option_d || currentQ.option4,
      ]
    : [];

  const reviewItems = (results?.results || []).filter((item) => {
    if (reviewFilter === 'missed') return !item.isCorrect;
    if (reviewFilter === 'correct') return item.isCorrect;
    return true;
  });

  const missedCount = (results?.results || []).filter((r) => !r.isCorrect).length;

  return (
    <AppShell userName={userName} mainClassName="max-w-5xl">
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="size-8 border-2 border-primary/25 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <div className="mb-4">
            <button
              type="button"
              onClick={() => navigate('/topics')}
              className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ChevronLeft size={15} />
              Exit to Syllabus
            </button>
          </div>

          {submitted && results ? (
            <div className="space-y-6">
              {/* Summary Header Card */}
              <Card className="p-6 sm:p-8 border-success/35">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <Badge variant={results.percentage >= 70 ? 'success' : 'warning'} className="mb-3">
                      Quiz Completed · {topicName}
                    </Badge>
                    <div className="flex items-baseline gap-3">
                      <span className="font-editorial text-4xl sm:text-5xl font-bold text-foreground tabular-nums">
                        {results.score}/{results.totalQuestions}
                      </span>
                      <span className="font-mono text-base font-bold text-primary">
                        {results.percentage}% Accuracy
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      Review each explanation below or jump straight into Gemini Doubt Chat on any missed question.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 shrink-0">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => setReloadNonce((n) => n + 1)}
                    >
                      <RotateCcw size={14} />
                      New Live Quiz
                    </Button>
                    <Button variant="outline" size="md" onClick={() => navigate('/dashboard')}>
                      Go to Dashboard
                    </Button>
                    <Button variant="outline" size="md" onClick={() => navigate('/topics')}>
                      Try Another Topic
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Review Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-editorial text-xl font-bold text-foreground">
                  Question-by-Question Review
                </h2>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Filter reviewed questions">
                  {[
                    { id: 'all', label: `All (${results.results?.length || 0})` },
                    { id: 'missed', label: `Missed (${missedCount})` },
                    {
                      id: 'correct',
                      label: `Correct (${(results.results?.length || 0) - missedCount})`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReviewFilter(tab.id)}
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        reviewFilter === tab.id
                          ? 'bg-foreground text-background border-foreground'
                          : 'bg-card text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Per-Question Explanations + Ask AI Why */}
              <div className="space-y-4">
                {reviewItems.map((item, idx) => (
                  <Card
                    key={item.questionId || idx}
                    className={`p-5 sm:p-6 ${
                      item.isCorrect ? 'border-success/35' : 'border-destructive/35'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                      <div className="flex items-start gap-2.5">
                        {item.isCorrect ? (
                          <CheckCircle size={18} className="text-success shrink-0 mt-0.5" />
                        ) : (
                          <XCircle size={18} className="text-destructive shrink-0 mt-0.5" />
                        )}
                        <h3 className="text-base font-bold text-foreground leading-snug">
                          {item.questionText}
                        </h3>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => handleAskAIWhy(item)}
                      >
                        <MessageSquare size={14} className="text-primary" />
                        Ask AI Why
                      </Button>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3 text-sm mb-3">
                      <div className="rounded-lg border border-border bg-background px-3.5 py-2.5">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground block mb-0.5">
                          Your Answer
                        </span>
                        <span
                          className={`font-semibold ${
                            item.isCorrect ? 'text-success' : 'text-destructive'
                          }`}
                        >
                          {item.userAnswer || 'Not answered'}
                        </span>
                      </div>

                      <div className="rounded-lg border border-border bg-background px-3.5 py-2.5">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground block mb-0.5">
                          Correct Answer
                        </span>
                        <span className="font-semibold text-success">{item.correctAnswer}</span>
                      </div>
                    </div>

                    {item.explanation && (
                      <div className="rounded-lg bg-secondary/60 border border-border px-4 py-3 text-sm text-foreground leading-relaxed">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary block mb-1">
                          Explanation
                        </span>
                        {item.explanation}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-6 items-start">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                        {topicName}
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-success/10 border border-success/30 px-2.5 py-0.5 text-[11px] font-medium text-success">
                        <Radio size={11} />
                        {providerLabel}
                      </span>
                    </div>
                    <h1 className="font-editorial text-2xl font-bold text-foreground mt-0.5">
                      Question {currentQuestion + 1} of {quizData.length}
                    </h1>
                  </div>

                  <div className="flex items-center gap-2 px-3.5 min-h-[44px] rounded-lg bg-card border border-border">
                    <Clock size={15} className="text-primary" />
                    <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                      {formatTime(timeLeft)}
                    </span>
                  </div>
                </div>

                {currentQ && (
                  <Card className="p-6 sm:p-7">
                    {(currentQ.difficulty || currentQ.category) && (
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        {currentQ.category && (
                          <Badge variant="outline">{currentQ.category}</Badge>
                        )}
                        {currentQ.difficulty && (
                          <Badge variant="outline" className="uppercase">
                            {currentQ.difficulty}
                          </Badge>
                        )}
                      </div>
                    )}
                    <h2 className="font-editorial text-xl font-bold text-foreground mb-6 leading-snug">
                      {currentQ.question_text || currentQ.question}
                    </h2>

                    <div className="space-y-3">
                      {options.map((option, idx) => {
                        const labels = ['A', 'B', 'C', 'D'];
                        const isSelected = answers[qId] === option;
                        return (
                          <label
                            key={option}
                            className={`flex items-center gap-4 min-h-[52px] p-4 rounded-xl border cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-primary/10 border-primary text-foreground'
                                : 'bg-background border-border hover:border-foreground/25 hover:bg-secondary/50'
                            }`}
                          >
                            <div
                              className={`size-8 rounded-lg border flex items-center justify-center font-mono text-xs font-bold shrink-0 transition-colors ${
                                isSelected
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-secondary text-muted-foreground'
                              }`}
                            >
                              {labels[idx]}
                            </div>
                            <input
                              type="radio"
                              name={`question-${qId}`}
                              value={option}
                              checked={isSelected}
                              onChange={() => handleAnswerSelect(qId, option)}
                              disabled={submitted}
                              className="sr-only"
                            />
                            <span
                              className={`text-sm leading-relaxed ${
                                isSelected ? 'text-foreground font-semibold' : 'text-foreground/85'
                              }`}
                            >
                              {option}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </Card>
                )}

                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
                    disabled={currentQuestion === 0}
                  >
                    <ChevronLeft size={15} />
                    Previous
                  </Button>

                  {currentQuestion === quizData.length - 1 ? (
                    <Button
                      variant="primary"
                      size="md"
                      onClick={handleSubmit}
                      disabled={submitting}
                    >
                      {submitting ? 'Submitting...' : 'Submit Quiz'}
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() =>
                        setCurrentQuestion(Math.min(quizData.length - 1, currentQuestion + 1))
                      }
                    >
                      Next
                      <ChevronRight size={15} />
                    </Button>
                  )}
                </div>
              </div>

              <Card className="p-5 space-y-4 lg:sticky lg:top-24">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Question Map
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                    {Object.keys(answers).length} of {quizData.length} answered
                  </p>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {quizData.map((q, idx) => {
                    const id = q.question_id || q.id;
                    const isAnswered = Boolean(answers[id]);
                    const isCurrent = idx === currentQuestion;
                    return (
                      <button
                        key={id || idx}
                        type="button"
                        aria-label={`Go to question ${idx + 1}`}
                        onClick={() => setCurrentQuestion(idx)}
                        className={`min-h-[44px] rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer ${
                          isCurrent
                            ? 'border-primary bg-primary text-primary-foreground'
                            : isAnswered
                            ? 'border-accent/40 bg-accent/15 text-foreground'
                            : 'border-border bg-background text-muted-foreground hover:bg-secondary'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                <Button
                  variant="primary"
                  size="md"
                  className="w-full"
                  onClick={handleSubmit}
                  disabled={submitting || Object.keys(answers).length !== quizData.length}
                >
                  {submitting
                    ? 'Submitting...'
                    : `Submit (${Object.keys(answers).length}/${quizData.length})`}
                </Button>
              </Card>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
};

export default QuizPage;
