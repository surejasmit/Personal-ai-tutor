import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, ChevronDown, LogOut, UserRound, BookOpen, TrendingUp, Award } from 'lucide-react';

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user')) || null;
  } catch {
    return null;
  }
};

const getDisplayName = (user) => (
  user?.name || user?.username || user?.email?.split('@')[0] || 'Student'
);

const StudentProfileMenu = ({ compact = false }) => {
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    topicsCompleted: 0,
    topicsThisWeek: 0,
    averageScore: 0,
  });

  const token = localStorage.getItem('token');
  const name = getDisplayName(profile);
  const initial = useMemo(() => name.charAt(0).toUpperCase(), [name]);

  useEffect(() => {
    if (!token) return;

    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError('');
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
        const { data } = await axios.get(`${API_URL}/api/profile/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const user = data?.user || data;
        setProfile(user);
        localStorage.setItem('user', JSON.stringify(user));
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [token]);

  useEffect(() => {
    if (!token || !profile?.id) return;

    const fetchStats = async () => {
      try {
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
        const { data } = await axios.get(`${API_URL}/api/dashboard/${profile.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStats({
          topicsCompleted: data?.topicsCompleted || 0,
          topicsThisWeek: data?.topicsThisWeek || 0,
          averageScore: Math.round(data?.averageScore) || 0,
        });
      } catch {
        // silent fallback
      }
    };

    fetchStats();
  }, [token, profile?.id]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setOpen(false);
    navigate('/login');
  };

  if (!token) return null;

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={`flex items-center rounded-lg border border-transparent hover:border-border hover:bg-card transition-all ${
          compact ? 'gap-2 px-2 py-1.5' : 'gap-3 px-3 py-1.5'
        }`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-mono text-sm font-bold">
          {loading ? <UserRound size={17} /> : initial}
        </span>

        {!compact && (
          <span className="hidden max-w-36 truncate text-sm font-semibold text-foreground sm:block">
            {loading ? 'Loading...' : name}
          </span>
        )}

        <ChevronDown
          size={16}
          className={`text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-xl border border-border bg-card shadow-lg animate-fade-in"
        >
          <div className="border-b border-border px-5 py-5">
            <div className="flex items-center gap-4 mb-3">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-mono text-xl font-bold">
                {loading ? <UserRound size={22} /> : initial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-bold text-foreground">
                  {loading ? 'Loading...' : name}
                </p>
                <p className="truncate text-xs text-muted-foreground mt-0.5">
                  {loading ? 'Please wait' : profile?.email || 'Email unavailable'}
                </p>
                {profile?.level && (
                  <p className="font-mono text-xs font-semibold text-primary mt-1">
                    Level: {profile.level}
                  </p>
                )}
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="border-b border-border px-5 py-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Progress &amp; Topics
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-lg bg-secondary/70 border border-border px-2.5 py-2.5 text-center">
                <div className="flex justify-center mb-1.5">
                  <BookOpen size={16} className="text-primary" />
                </div>
                <p className="text-base font-bold text-foreground tabular-nums">{stats.topicsCompleted}</p>
                <p className="text-[11px] text-muted-foreground">Topics</p>
              </div>

              <div className="rounded-lg bg-secondary/70 border border-border px-2.5 py-2.5 text-center">
                <div className="flex justify-center mb-1.5">
                  <TrendingUp size={16} className="text-accent" />
                </div>
                <p className="text-base font-bold text-foreground tabular-nums">{stats.topicsThisWeek}</p>
                <p className="text-[11px] text-muted-foreground">This Week</p>
              </div>

              <div className="rounded-lg bg-secondary/70 border border-border px-2.5 py-2.5 text-center">
                <div className="flex justify-center mb-1.5">
                  <Award size={16} className="text-warning" />
                </div>
                <p className="text-base font-bold text-foreground tabular-nums">{stats.averageScore}%</p>
                <p className="text-[11px] text-muted-foreground">Avg Score</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-5 py-3 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            role="menuitem"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      )}
    </div>
  );
};

export default StudentProfileMenu;
