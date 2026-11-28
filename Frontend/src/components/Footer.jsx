import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="border-t border-border bg-card/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-lg bg-foreground text-background flex items-center justify-center font-mono text-xs font-bold">
            AT
          </div>
          <div>
            <span className="font-editorial text-base font-bold text-foreground block leading-none">
              AI Tutor
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              Adaptive CS Practice &amp; Gemini Doubt Studio
            </span>
          </div>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link to="/topics" className="hover:text-foreground transition-colors">
            Curriculum
          </Link>
          <Link to="/dashboard" className="hover:text-foreground transition-colors">
            Dashboard
          </Link>
          <Link to="/ai-tutor" className="hover:text-foreground transition-colors">
            ML Advisor
          </Link>
          <Link to="/chatbot" className="hover:text-foreground transition-colors">
            Doubt Chat
          </Link>
          <Link to="/login" className="hover:text-foreground transition-colors">
            Sign In
          </Link>
        </nav>

        <p className="font-mono text-xs text-muted-foreground">
          © 2026 AI Tutor
        </p>
      </div>
    </footer>
  );
};

export default Footer;
