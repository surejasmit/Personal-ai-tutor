import { Link } from 'react-router-dom';
import { ArrowLeft, Home, Search } from 'lucide-react';
import Navbar from '../components/Navbar';
import { Button } from '../components/ui/Button';

const NotFound = () => {
  return (
    <div className="min-h-screen bg-background text-foreground editorial-grid">
      <Navbar />

      <main className="flex flex-col items-center justify-center min-h-screen px-4 pt-20 pb-16 text-center">
        <span className="font-mono text-xs font-semibold uppercase tracking-widest text-primary mb-4">
          Index Error · Route Missing
        </span>

        <h1 className="font-editorial text-[8rem] sm:text-[11rem] font-bold leading-none tracking-tight text-foreground select-none">
          404
        </h1>

        <div className="max-w-md mt-3 mb-8 space-y-2">
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
            Page not found
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            The study page you requested doesn&apos;t exist or has been relocated within the workspace.
          </p>
        </div>

        <div className="w-full max-w-md mb-8">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-card border border-border text-left">
            <Search size={16} className="text-muted-foreground shrink-0" />
            <span className="text-xs sm:text-sm text-muted-foreground truncate">
              Missing path:{' '}
              <code className="px-1.5 py-0.5 rounded bg-secondary font-mono text-xs text-primary">
                {window.location.pathname}
              </code>
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
          <Link to="/" className="flex-1">
            <Button variant="primary" size="lg" className="w-full">
              <Home size={16} />
              Go Home
            </Button>
          </Link>
          <Button
            variant="outline"
            size="lg"
            className="flex-1"
            onClick={() => window.history.back()}
          >
            <ArrowLeft size={16} />
            Go Back
          </Button>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          {[
            { label: 'Dashboard', to: '/dashboard' },
            { label: 'Topics', to: '/topics' },
            { label: 'AI Tutor', to: '/ai-tutor' },
            { label: 'Chatbot', to: '/chatbot' },
          ].map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="text-muted-foreground hover:text-primary font-medium transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
};

export default NotFound;
