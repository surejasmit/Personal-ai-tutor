import {
  LayoutDashboard,
  TrendingUp,
  BookOpen,
  Bot,
  MessageSquare,
  Settings,
  Compass,
  ChevronRight,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { cn, getDisplayName, getStoredUser } from '../../lib/utils';

const Sidebar = ({ mobileOpen = false, onClose }) => {
  const navigate = useNavigate();
  const [userName] = useState(() => getDisplayName(getStoredUser()));

  const menuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard', code: '01' },
    { icon: Bot, label: 'AI Recommendation', path: '/ai-tutor', code: '02' },
    { icon: BookOpen, label: 'Courses & Quizzes', path: '/topics', code: '03' },
    { icon: TrendingUp, label: 'Analytics', path: '/progress', code: '04' },
    { icon: MessageSquare, label: 'AI Chatbot', path: '/chatbot', code: '05' },
    { icon: Settings, label: 'Settings', path: '/profile', code: '06' },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed left-0 top-0 h-screen w-60 bg-sidebar text-sidebar-foreground border-r border-border flex flex-col z-50 transition-transform duration-200 ease-out',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-border">
          <button
            type="button"
            onClick={() => {
              navigate('/dashboard');
              onClose?.();
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="size-8 rounded-lg bg-foreground text-background flex items-center justify-center font-mono text-xs font-bold">
              AT
            </div>
            <div>
              <span className="font-editorial text-lg font-bold text-foreground block leading-none">
                AI Tutor
              </span>
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Workspace
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          <p className="px-3 pb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Study Index
          </p>
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => onClose?.()}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150 relative group',
                  isActive
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground font-medium'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-primary rounded-r-full" />
                  )}
                  <item.icon
                    size={17}
                    className={isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}
                  />
                  <span className="text-sm flex-1 truncate">{item.label}</span>
                  <span className="font-mono text-[10px] opacity-50">{item.code}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Study Tip / ML Path Card */}
        <div className="mx-3 mb-3">
          <div className="rounded-xl bg-card border border-border p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-accent">
              <Compass size={15} />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                ML Path Engine
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Every quiz refines your Random Forest study recommendation.
            </p>
            <button
              type="button"
              onClick={() => {
                navigate('/topics');
                onClose?.();
              }}
              className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-foreground text-background hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-1.5"
            >
              Practice a Topic
              <ChevronRight size={13} />
            </button>
          </div>
        </div>

        {/* User Profile Footer */}
        <div className="border-t border-border p-3">
          <button
            type="button"
            onClick={() => {
              navigate('/profile');
              onClose?.();
            }}
            className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg hover:bg-secondary transition-colors"
          >
            <div className="size-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-mono text-xs font-bold shrink-0">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{userName}</p>
              <p className="text-xs text-muted-foreground">Account settings</p>
            </div>
            <ChevronRight size={14} className="text-muted-foreground shrink-0" />
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
