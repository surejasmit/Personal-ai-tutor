import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { cn, focusRing } from '../../lib/utils';

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: 'Overview', path: '/dashboard' },
  { icon: BookOpen, label: 'Practice', path: '/topics' },
  { icon: Bot, label: 'AI Advisor', path: '/ai-tutor' },
  { icon: TrendingUp, label: 'Analytics', path: '/progress' },
  { icon: MessageSquare, label: 'Doubt Chat', path: '/chatbot' },
];

export function AppShell({
  userName = 'Student',
  children,
  fullHeight = false,
  mainClassName,
}) {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setProfileOpen(false);
    navigate('/login');
  };

  return (
    <div
      className={cn(
        'min-h-screen bg-background text-foreground flex flex-col',
        fullHeight && 'h-screen overflow-hidden'
      )}
    >
      {/* Top Studio Header — replaces repetitive AI left sidebar */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md shrink-0">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand + Inline Navigation */}
          <div className="flex items-center gap-6 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className={cn('flex items-center gap-2.5 text-left rounded-lg py-1 cursor-pointer', focusRing)}
            >
              <span className="size-9 rounded-lg bg-foreground text-background flex items-center justify-center font-mono text-xs font-bold shrink-0">
                AT
              </span>
              <span className="font-editorial text-lg font-bold text-foreground whitespace-nowrap">
                AI Tutor
              </span>
            </button>

            <nav className="hidden lg:flex items-center gap-1" aria-label="Workspace navigation">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-lg text-sm transition-colors whitespace-nowrap',
                      focusRing,
                      isActive
                        ? 'bg-secondary text-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60 font-medium'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        size={15}
                        className={isActive ? 'text-primary' : 'text-muted-foreground'}
                      />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />

            {/* Profile Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className={cn(
                  'inline-flex items-center gap-2.5 min-h-[44px] px-2.5 rounded-lg border border-border bg-card hover:bg-secondary transition-colors cursor-pointer',
                  focusRing
                )}
              >
                <span className="size-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-mono text-xs font-bold">
                  {userName ? userName.charAt(0).toUpperCase() : 'S'}
                </span>
                <span className="hidden sm:inline text-sm font-semibold text-foreground max-w-28 truncate">
                  {userName || 'Student'}
                </span>
                <ChevronDown
                  size={15}
                  className={`text-muted-foreground transition-transform ${profileOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-card shadow-lg overflow-hidden z-50 animate-fade-in"
                >
                  <div className="px-4 py-3 border-b border-border bg-secondary/40">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {userName || 'Student'}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Student studio
                    </p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full flex items-center gap-3 px-4 min-h-[44px] text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
                  >
                    <User size={15} />
                    Profile
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full flex items-center gap-3 px-4 min-h-[44px] text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
                  >
                    <Settings size={15} />
                    Account Settings
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 min-h-[44px] text-sm text-destructive hover:bg-destructive/10 transition-colors border-t border-border cursor-pointer"
                  >
                    <LogOut size={15} />
                    Log Out
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className={cn(
                'lg:hidden inline-flex items-center justify-center size-11 rounded-lg border border-border bg-card text-foreground hover:bg-secondary cursor-pointer',
                focusRing
              )}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile workspace navigation"
            className="lg:hidden border-t border-border bg-card px-4 py-3 space-y-1 animate-fade-in"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 min-h-[44px] px-3.5 rounded-lg text-sm transition-colors',
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground font-medium'
                  )
                }
              >
                <item.icon size={16} />
                <span>{item.label}</span>
              </NavLink>
            ))}
            <NavLink
              to="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 min-h-[44px] px-3.5 rounded-lg text-sm transition-colors border-t border-border mt-2 pt-2',
                  isActive
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground font-medium'
                )
              }
            >
              <Settings size={16} />
              <span>Settings</span>
            </NavLink>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main
        className={cn(
          'flex-1 w-full',
          !fullHeight && 'max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8',
          mainClassName
        )}
      >
        {children}
      </main>
    </div>
  );
}
