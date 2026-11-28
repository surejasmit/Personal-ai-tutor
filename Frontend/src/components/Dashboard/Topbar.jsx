import { useEffect, useRef, useState } from 'react';
import { Search, ChevronDown, User, Settings, LogOut, Menu, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ThemeToggle } from '../ui/ThemeToggle';

const TopBar = ({
  userName,
  onMenuToggle,
  searchPlaceholder = 'Search courses, topics, or ask AI...',
  onSearchChange,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleProfileClick = () => {
    setMenuOpen(false);
    navigate('/profile');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setMenuOpen(false);
    navigate('/login');
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && searchText.trim() && !onSearchChange) {
      navigate('/topics');
    }
  };

  return (
    <header className="sticky top-0 z-30 h-16 flex items-center justify-between gap-4 px-4 sm:px-8 bg-background/85 backdrop-blur-md border-b border-border">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center size-9 rounded-lg border border-border bg-card text-foreground hover:bg-secondary shrink-0"
          >
            <Menu size={18} />
          </button>
        )}

        <div className="flex items-center gap-2.5 bg-card px-3.5 h-10 rounded-lg border border-border w-full max-w-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-ring/20">
          <Search size={16} className="text-muted-foreground shrink-0" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              onSearchChange?.(e.target.value);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder={searchPlaceholder}
            className="bg-transparent outline-none text-sm w-full text-foreground placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/chatbot')}
          className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors"
        >
          <Sparkles size={14} className="text-primary" />
          Ask AI Tutor
        </button>

        <ThemeToggle />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2.5 pl-2.5 pr-2 py-1 rounded-lg border border-transparent hover:border-border hover:bg-card transition-all"
          >
            <div className="size-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-mono text-xs font-bold">
              {userName ? userName.charAt(0).toUpperCase() : 'S'}
            </div>
            <span className="hidden sm:inline text-sm font-semibold text-foreground max-w-32 truncate">
              {userName || 'Student'}
            </span>
            <ChevronDown
              size={15}
              className={`text-muted-foreground transition-transform ${menuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-card shadow-lg overflow-hidden z-50 animate-fade-in"
            >
              <div className="px-4 py-3 border-b border-border bg-secondary/40">
                <p className="text-sm font-semibold text-foreground truncate">{userName || 'Student'}</p>
                <p className="font-mono text-[11px] text-muted-foreground">Student workspace</p>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={handleProfileClick}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                <User size={15} />
                Profile
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleProfileClick}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                <Settings size={15} />
                Account Settings
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors border-t border-border"
              >
                <LogOut size={15} />
                Log Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default TopBar;
