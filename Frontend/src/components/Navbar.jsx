import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { ThemeToggle } from './ui/ThemeToggle';
import { Button } from './ui/Button';
import { focusRing, cn } from '../lib/utils';

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const navLinks = [
    { label: 'Method', href: '/#method' },
    { label: 'Curriculum', href: '/#curriculum' },
    { label: 'Interactive Demo', href: '/#home' },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className={cn('flex items-center gap-2.5 rounded-lg py-1', focusRing)}>
            <div className="size-9 rounded-lg bg-foreground text-background flex items-center justify-center font-mono text-xs font-bold tracking-tight">
              AT
            </div>
            <span className="font-editorial text-xl font-bold text-foreground">
              AI Tutor
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className={cn(
                  'inline-flex items-center min-h-[44px] px-3.5 text-sm font-medium text-muted-foreground rounded-lg transition-colors hover:text-foreground hover:bg-secondary',
                  focusRing
                )}
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2.5">
            <ThemeToggle />
            <Link to="/login">
              <Button variant="ghost" size="md">
                Log in
              </Button>
            </Link>
            <Link to="/signup">
              <Button variant="primary" size="md">
                Open Studio
              </Button>
            </Link>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className={cn(
                'inline-flex items-center justify-center size-11 rounded-lg border border-border bg-card text-foreground cursor-pointer',
                focusRing
              )}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden px-4 pb-5 pt-2 border-t border-border bg-background/95 backdrop-blur-md animate-fade-in">
          <div className="space-y-1">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center min-h-[44px] px-3 text-sm font-medium text-muted-foreground rounded-lg hover:text-foreground hover:bg-secondary transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="pt-4 mt-3 border-t border-border flex flex-col gap-2">
            <Link to="/login" onClick={() => setMenuOpen(false)}>
              <Button variant="outline" className="w-full">
                Log in
              </Button>
            </Link>
            <Link to="/signup" onClick={() => setMenuOpen(false)}>
              <Button variant="primary" className="w-full">
                Open Studio
              </Button>
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
