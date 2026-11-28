import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  MessageSquare,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const CURRICULUM = [
  {
    code: 'CS-01',
    name: 'Data Structures',
    tier: 'Foundation',
    topics: 'Trees, Graphs, Hash Maps, Heaps',
    questions: 54,
  },
  {
    code: 'CS-02',
    name: 'Algorithms',
    tier: 'Intermediate',
    topics: 'DP, Greedy, Divide & Conquer, Big-O',
    questions: 57,
  },
  {
    code: 'CS-03',
    name: 'Object-Oriented Programming',
    tier: 'Foundation',
    topics: 'Polymorphism, SOLID, Design Patterns',
    questions: 58,
  },
  {
    code: 'CS-04',
    name: 'DBMS & SQL',
    tier: 'Foundation',
    topics: 'Normalization, Indexing, ACID, Joins',
    questions: 56,
  },
  {
    code: 'CS-05',
    name: 'Operating Systems',
    tier: 'Intermediate',
    topics: 'Scheduling, Deadlocks, Virtual Memory',
    questions: 59,
  },
  {
    code: 'CS-06',
    name: 'Computer Networks',
    tier: 'Intermediate',
    topics: 'TCP/IP, Routing, HTTP, TLS Handshake',
    questions: 63,
  },
  {
    code: 'CS-07',
    name: 'Web Development',
    tier: 'Foundation',
    topics: 'DOM, React, REST APIs, Security',
    questions: 67,
  },
  {
    code: 'CS-08',
    name: 'AI & Machine Learning',
    tier: 'Advanced',
    topics: 'Random Forests, Backprop, Evaluation',
    questions: 63,
  },
];

const LOOP_ROWS = [
  {
    step: '01',
    title: 'Timed Diagnostic Sprints',
    detail:
      'Each session pulls 8 randomized MCQs from a 470+ question bank with a 10-minute focus clock so pacing is measured alongside accuracy.',
    meta: '8 Questions · 10 Min',
  },
  {
    step: '02',
    title: 'Random Forest Topic Routing',
    detail:
      'After submission, a scikit-learn classifier evaluates your score, wrong answers, and solve time to route your next session automatically.',
    meta: 'ML Classifier',
  },
  {
    step: '03',
    title: 'Telemetry Without Clutter',
    detail:
      'Track 30-day consistency heatmaps, week-over-week deltas, and per-subject sparklines so weak areas are obvious at a glance.',
    meta: 'Analytics',
  },
  {
    step: '04',
    title: 'Streaming Doubt Resolution',
    detail:
      'Stuck on a concept? Launch the Gemini tutor directly with pre-filled context for step-by-step explanations and code walkthroughs.',
    meta: 'Gemini SSE Chat',
  },
];

const InteractiveWorkbook = () => {
  const [activeTab, setActiveTab] = useState('quiz');
  const [selected, setSelected] = useState(1);

  const options = [
    { key: 'A', label: 'O(n²)', desc: 'Quadratic worst case' },
    { key: 'B', label: 'O(n log n)', desc: 'Guaranteed Merge Sort bound' },
    { key: 'C', label: 'O(1)', desc: 'Constant space lookup' },
  ];

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
      {/* Notebook Tab Bar */}
      <div className="flex items-center justify-between border-b border-border bg-secondary/50 px-3">
        <div className="flex items-center" role="tablist" aria-label="Workspace preview tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quiz'}
            onClick={() => setActiveTab('quiz')}
            className={`min-h-[44px] px-3.5 text-xs font-mono font-semibold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'quiz'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            01 · Diagnostic
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ml'}
            onClick={() => setActiveTab('ml')}
            className={`min-h-[44px] px-3.5 text-xs font-mono font-semibold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'ml'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            02 · ML Routing &amp; AI
          </button>
        </div>
        <span className="hidden sm:inline font-mono text-[11px] text-muted-foreground pr-2">
          Live Preview
        </span>
      </div>

      {activeTab === 'quiz' ? (
        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-primary font-semibold uppercase tracking-wider">
              Algorithms · Q04 / 08
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              08:42 left
            </span>
          </div>

          <h3 className="font-editorial text-xl font-bold text-foreground leading-snug">
            Which bound holds for Merge Sort in the worst case?
          </h3>

          <div className="space-y-2">
            {options.map((opt, idx) => {
              const isSelected = selected === idx;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelected(idx)}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary/10 text-foreground'
                      : 'border-border bg-background hover:bg-secondary/60 text-muted-foreground'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`size-6 rounded font-mono text-xs font-bold flex items-center justify-center ${
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      {opt.key}
                    </span>
                    <span className="font-mono text-sm font-semibold">{opt.label}</span>
                  </div>
                  <span className="text-xs text-muted-foreground hidden sm:inline">
                    {isSelected && idx === 1 ? 'Correct · Optimal' : opt.desc}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span>Select an answer to test interaction</span>
            <Link to="/topics" className="font-semibold text-primary hover:underline inline-flex items-center gap-1">
              Open real quiz
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-accent">
              <Compass size={16} />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                Random Forest Decision Rules
              </span>
            </div>
            <div className="divide-y divide-border rounded-lg border border-border bg-background text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="font-mono font-semibold text-destructive">&lt; 50% Score</span>
                <span className="text-muted-foreground">Revisit same topic for reinforcement</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="font-mono font-semibold text-warning">50–80% Score</span>
                <span className="text-muted-foreground">Advance to next sequential CS track</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="font-mono font-semibold text-success">&gt; 80% Score</span>
                <span className="text-muted-foreground">Skip ahead two modules</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-secondary/45 p-4 space-y-2">
            <div className="flex items-center gap-2 text-primary">
              <MessageSquare size={15} />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                Gemini AI Tutor Response
              </span>
            </div>
            <p className="text-xs text-foreground leading-relaxed">
              Merge Sort splits the array in half at each level (<code className="chat-inline-code">log n</code> levels) and merges linearly (<code className="chat-inline-code">O(n)</code>) per level, guaranteeing <code className="chat-inline-code">O(n log n)</code> regardless of input order.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

const Landing = () => {
  const [tierFilter, setTierFilter] = useState('All');
  const tiers = ['All', 'Foundation', 'Intermediate', 'Advanced'];

  const visibleCurriculum = CURRICULUM.filter(
    (item) => tierFilter === 'All' || item.tier === tierFilter
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <main>
        {/* ─── Opening Split Workbench ─── */}
        <section id="home" className="pt-28 pb-16 lg:pt-32 lg:pb-24 border-b border-border editorial-grid">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-12 items-start">
              {/* Left Column */}
              <div className="space-y-6">
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                  Computer Science Study Atelier · 8 Tracks · 477 Questions
                </p>

                <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.06] text-foreground">
                  Practice computer science until every concept clicks.
                </h1>

                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                  Take timed diagnostic quizzes, let a Random Forest model pick your next study module, and unpack tough questions with a streaming Gemini tutor.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link to="/signup">
                    <Button variant="primary" size="lg">
                      Start Practicing Free
                      <ArrowRight size={16} />
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button variant="outline" size="lg">
                      Sign in to Workspace
                    </Button>
                  </Link>
                </div>

                {/* Direct Jump Strip (useful navigation instead of fake social proof) */}
                <div className="pt-6 border-t border-border">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground mb-3">
                    Popular Starting Tracks
                  </p>
                  <div className="divide-y divide-border rounded-xl border border-border bg-card">
                    {CURRICULUM.slice(0, 3).map((track) => (
                      <Link
                        key={track.code}
                        to="/topics"
                        className="flex items-center justify-between px-4 min-h-[44px] py-2.5 hover:bg-secondary/60 transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs font-bold text-primary">
                            {track.code}
                          </span>
                          <span className="text-sm font-semibold text-foreground truncate">
                            {track.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-xs text-muted-foreground">
                            {track.questions} Qs
                          </span>
                          <ArrowUpRight
                            size={15}
                            className="text-muted-foreground group-hover:text-primary transition-colors"
                          />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column — Interactive Notebook */}
              <div className="lg:pt-2">
                <InteractiveWorkbook />
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 1: Sticky Editorial Loop (5/7 split, no card grid) ─── */}
        <section id="method" className="py-16 lg:py-24 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-[5fr_7fr] gap-10 lg:gap-16 items-start">
              <div className="lg:sticky lg:top-24 space-y-4">
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
                  How It Works
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-foreground leading-tight">
                  A tight feedback loop instead of endless reading.
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-md">
                  Every quiz attempt updates your skill matrix, feeds the ML recommender, and gives your AI tutor concrete context.
                </p>
              </div>

              <div className="divide-y divide-border border-y border-border">
                {LOOP_ROWS.map((row, idx) => {
                  const accentDot = ['bg-brand-orange', 'bg-brand-blue', 'bg-brand-green'][idx % 3];
                  return (
                    <div
                      key={row.step}
                      className="py-6 sm:py-7 grid sm:grid-cols-[72px_1fr_auto] gap-3 sm:gap-5 items-start"
                    >
                      <span className="inline-flex items-center gap-2 font-mono text-sm font-bold text-foreground">
                        <span className={`size-2 rounded-full ${accentDot}`} aria-hidden="true" />
                        {row.step}
                      </span>
                      <div>
                        <h3 className="font-editorial text-xl font-bold text-foreground mb-1.5">
                          {row.title}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {row.detail}
                        </p>
                      </div>
                      <Badge variant="outline" className="justify-self-start sm:justify-self-end">
                        {row.meta}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 2: Filterable Curriculum Syllabus Table ─── */}
        <section id="curriculum" className="py-16 lg:py-24 bg-secondary/35 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-accent mb-2">
                  Curriculum Index
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-foreground">
                  Eight core computer science tracks.
                </h2>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter syllabus by difficulty">
                {tiers.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      tierFilter === tier
                        ? 'bg-foreground text-background border-foreground'
                        : 'bg-card text-muted-foreground border-border hover:text-foreground'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="divide-y divide-border">
                {visibleCurriculum.map((item, idx) => {
                  const dotColor = ['bg-brand-orange', 'bg-brand-blue', 'bg-brand-green'][idx % 3];
                  return (
                    <div
                      key={item.code}
                      className="grid grid-cols-1 md:grid-cols-[100px_1.2fr_1.5fr_120px_auto] gap-3 md:gap-4 items-center px-5 py-4 hover:bg-secondary/45 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-bold text-foreground">
                        <span className={`size-2 rounded-full ${dotColor}`} aria-hidden="true" />
                        {item.code}
                      </span>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{item.name}</h3>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      {item.topics}
                    </p>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          item.tier === 'Foundation'
                            ? 'success'
                            : item.tier === 'Intermediate'
                            ? 'warning'
                            : 'primary'
                        }
                      >
                        {item.tier}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between md:justify-end gap-4">
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {item.questions} Qs
                      </span>
                      <Link
                        to="/topics"
                        className="inline-flex items-center gap-1 min-h-[44px] px-2 text-xs font-semibold text-primary hover:underline"
                      >
                        Practice
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ─── Compact Closing Action Strip ─── */}
        <section className="py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 rounded-xl border border-border bg-card px-6 py-7 sm:px-8">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-success">
                  <CheckCircle2 size={15} />
                  <span>Free access · Offline security recovery · No credit card</span>
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
                  Ready to benchmark your CS fundamentals?
                </h2>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link to="/signup">
                  <Button variant="primary" size="lg">
                    Create Free Account
                    <ArrowRight size={16} />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="outline" size="lg">
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Landing;
