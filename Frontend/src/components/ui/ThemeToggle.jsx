import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/useTheme';
import { cn, focusRing } from '../../lib/utils';

export function ThemeToggle({ className }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light paper theme' : 'Switch to dark carbon theme'}
      className={cn(
        'inline-flex items-center justify-center size-11 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer',
        focusRing,
        className
      )}
    >
      {isDark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
