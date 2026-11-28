import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Brain,
  Database,
  Network,
  Code,
  Layers,
  Monitor,
  Cpu,
  Search,
  ArrowRight,
  LayoutGrid,
  List,
  Radio,
} from 'lucide-react';
import { AppShell } from '../components/ui/AppShell';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { getDisplayName, getStoredUser } from '../lib/utils';

const TopicSelection = () => {
  const navigate = useNavigate();
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('directory');
  const [quizSource, setQuizSource] = useState('live');
  const [quizDifficulty, setQuizDifficulty] = useState('all');
  const [questionAmount, setQuestionAmount] = useState(8);
  const [userName] = useState(() => getDisplayName(getStoredUser()));

  const filters = ['All', 'Beginner', 'Intermediate', 'Advanced'];

  const topicIcons = {
    'AI and ML': Brain,
    'AI/ML': Brain,
    AIML: Brain,
    Algorithms: Code,
    'Computer Networks': Network,
    CN: Network,
    Database: Database,
    DBMS: Database,
    'Data Structures': Layers,
    DSA: Layers,
    'Object-Oriented Programming': Cpu,
    OOP: Cpu,
    'Operating Systems': Monitor,
    'Operating System': Monitor,
    OS: Monitor,
    'Web Development': BookOpen,
  };

  const topicDifficulty = {
    'Data Structures': 'Beginner',
    DSA: 'Beginner',
    Algorithms: 'Intermediate',
    'Web Development': 'Beginner',
    Database: 'Beginner',
    DBMS: 'Beginner',
    'Computer Networks': 'Intermediate',
    CN: 'Intermediate',
    'Operating Systems': 'Intermediate',
    'Operating System': 'Intermediate',
    OS: 'Intermediate',
    'AI and ML': 'Advanced',
    'AI/ML': 'Advanced',
    AIML: 'Advanced',
    'Object-Oriented Programming': 'Beginner',
    OOP: 'Beginner',
  };

  useEffect(() => {
    const fetchTopics = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/quiz/topics`
        );
        const data = await response.json();
        if (response.ok) {
          setTopics(data.topics || []);
        } else {
          setTopics([]);
        }
      } catch (error) {
        console.error('Error fetching topics:', error);
        setTopics([]);
      } finally {
        setLoading(false);
      }
    };

    fetchTopics();
  }, []);

  const getDifficultyVariant = (difficulty) => {
    switch (difficulty) {
      case 'Beginner':
        return 'success';
      case 'Intermediate':
        return 'warning';
      case 'Advanced':
        return 'primary';
      default:
        return 'outline';
    }
  };

  const filteredTopics = topics.filter((topic) => {
    const difficulty = topicDifficulty[topic.topic_name] || 'Beginner';
    const matchesDifficulty = filter === 'All' || difficulty === filter;
    const matchesSearch =
      searchQuery.trim() === '' ||
      topic.topic_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (topic.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDifficulty && matchesSearch;
  });

  const buildQuizPath = (topicId) =>
    `/quiz/${topicId}?source=${encodeURIComponent(quizSource)}&difficulty=${encodeURIComponent(
      quizDifficulty
    )}&amount=${questionAmount}`;

  return (
    <AppShell userName={userName}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary mb-1">
            Practice Directory · Live API
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
            CS Syllabus &amp; Live Diagnostic Quizzes
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Questions are fetched live per CS subject via QuizAPI &amp; OpenTDB with instant explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-card px-3.5 h-11 rounded-lg border border-border w-full sm:w-64 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-ring/20">
            <Search size={16} className="text-muted-foreground shrink-0" />
            <label htmlFor="topic-search" className="sr-only">
              Filter topics
            </label>
            <input
              id="topic-search"
              type="text"
              placeholder="Search topics..."
              className="bg-transparent outline-none text-sm w-full text-foreground placeholder:text-muted-foreground"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Directory vs Grid View Switch */}
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            <button
              type="button"
              aria-label="Directory list view"
              onClick={() => setViewMode('directory')}
              className={`inline-flex items-center justify-center size-10 rounded-md transition-colors cursor-pointer ${
                viewMode === 'directory'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List size={16} />
            </button>
            <button
              type="button"
              aria-label="Card grid view"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center justify-center size-10 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Pills + Live Quiz Settings */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by difficulty">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                filter === f
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground hover:bg-secondary'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-border bg-card text-xs">
            <Radio size={13} className="text-success shrink-0" />
            <label htmlFor="quiz-source-select" className="text-muted-foreground font-medium">
              Source:
            </label>
            <select
              id="quiz-source-select"
              value={quizSource}
              onChange={(e) => setQuizSource(e.target.value)}
              className="bg-transparent font-semibold text-foreground outline-none cursor-pointer"
            >
              <option value="live" className="bg-card text-foreground">Live CS API (QuizAPI)</option>
              <option value="opentdb" className="bg-card text-foreground">OpenTDB (Computers)</option>
              <option value="opentdb_gadgets" className="bg-card text-foreground">OpenTDB (Cat 30 Gadgets)</option>
              <option value="local" className="bg-card text-foreground">Offline Bank</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-border bg-card text-xs">
            <label htmlFor="quiz-diff-select" className="text-muted-foreground font-medium">
              Difficulty:
            </label>
            <select
              id="quiz-diff-select"
              value={quizDifficulty}
              onChange={(e) => setQuizDifficulty(e.target.value)}
              className="bg-transparent font-semibold text-foreground outline-none cursor-pointer"
            >
              <option value="all" className="bg-card text-foreground">Any</option>
              <option value="easy" className="bg-card text-foreground">Easy</option>
              <option value="medium" className="bg-card text-foreground">Medium</option>
              <option value="hard" className="bg-card text-foreground">Hard</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-border bg-card text-xs">
            <label htmlFor="quiz-amount-select" className="text-muted-foreground font-medium">
              Questions:
            </label>
            <select
              id="quiz-amount-select"
              value={questionAmount}
              onChange={(e) => setQuestionAmount(Number(e.target.value))}
              className="bg-transparent font-semibold text-foreground outline-none cursor-pointer"
            >
              <option value={8} className="bg-card text-foreground">8 Qs</option>
              <option value={10} className="bg-card text-foreground">10 Qs</option>
              <option value={15} className="bg-card text-foreground">15 Qs</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="size-8 border-2 border-primary/25 border-t-primary rounded-full animate-spin" />
        </div>
      ) : filteredTopics.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-muted-foreground text-sm">
            No matching courses found. Try clearing your filter or search query.
          </p>
        </Card>
      ) : viewMode === 'directory' ? (
        /* Structured Syllabus Directory */
        <Card className="overflow-hidden">
          <div className="hidden md:grid grid-cols-[1.4fr_2fr_140px_110px_140px] gap-4 px-5 py-3 border-b border-border bg-secondary/45 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Topic</span>
            <span>Overview</span>
            <span>Difficulty</span>
            <span>Bank Size</span>
            <span className="text-right">Action</span>
          </div>

          <div className="divide-y divide-border">
            {filteredTopics.map((topic, idx) => {
              const Icon = topicIcons[topic.topic_name] || BookOpen;
              const difficulty = topicDifficulty[topic.topic_name] || 'Beginner';
              const iconAccent = [
                'bg-brand-orange/20 border-brand-orange/40',
                'bg-brand-blue/20 border-brand-blue/40',
                'bg-brand-green/20 border-brand-green/40',
              ][idx % 3];

              return (
                <div
                  key={topic.id}
                  className="grid grid-cols-1 md:grid-cols-[1.4fr_2fr_140px_110px_140px] gap-3 md:gap-4 items-center px-5 py-4 hover:bg-secondary/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`size-10 rounded-lg border flex items-center justify-center text-foreground shrink-0 ${iconAccent}`}>
                      <Icon size={18} />
                    </div>
                    <h2 className="text-base font-bold text-foreground truncate">
                      {topic.topic_name}
                    </h2>
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {topic.description || 'Core computer science concepts and problem solving.'}
                  </p>

                  <div>
                    <Badge variant={getDifficultyVariant(difficulty)}>{difficulty}</Badge>
                  </div>

                  <span className="font-mono text-xs font-semibold text-success tabular-nums flex items-center gap-1">
                    <Radio size={12} />
                    Live API
                  </span>

                  <div className="md:text-right">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => navigate(buildQuizPath(topic.id))}
                    >
                      Start Live Quiz
                      <ArrowRight size={14} />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        /* Optional Card Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredTopics.map((topic) => {
            const Icon = topicIcons[topic.topic_name] || BookOpen;
            const difficulty = topicDifficulty[topic.topic_name] || 'Beginner';

            return (
              <Card
                key={topic.id}
                className="p-5 hover:border-primary/45 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="size-11 rounded-xl bg-secondary border border-border flex items-center justify-center text-primary">
                      <Icon size={20} />
                    </div>
                    <Badge variant={getDifficultyVariant(difficulty)}>{difficulty}</Badge>
                  </div>

                  <h3 className="font-editorial text-lg font-bold text-foreground mb-1.5">
                    {topic.topic_name}
                  </h3>

                  <p className="text-xs text-muted-foreground leading-relaxed mb-5 line-clamp-2">
                    {topic.description || 'Core computer science concepts and practice problems.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-border flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-success tabular-nums inline-flex items-center gap-1">
                    <Radio size={12} />
                    Live API
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(buildQuizPath(topic.id))}
                  >
                    Start Live Quiz
                    <ArrowRight size={13} />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
};

export default TopicSelection;
