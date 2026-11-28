import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  LockKeyhole,
  Mail,
  ShieldQuestion,
  User,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Label, Select } from '../components/ui/Input';

const SignUp = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [securityQuestion, setSecurityQuestion] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const securityQuestions = [
    'What is your favorite color?',
    'What was the name of your first pet?',
    'What city were you born in?',
    "What is your mother's maiden name?",
    'What was your childhood nickname?',
    'What is the name of your favorite teacher?',
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!name || !email || !password || !securityQuestion || !securityAnswer) {
      setError('Please fill all required fields.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, securityQuestion, securityAnswer }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.message || 'Sign up failed');
        return;
      }

      setSuccess('Account created! Redirecting to login...');
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setError(err.message || 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground editorial-grid">
      <Navbar />

      <main className="max-w-lg mx-auto pt-28 pb-16 px-4 sm:px-6">
        <div className="mb-6">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary mb-2">
            Create Study Profile
          </p>
          <h1 className="font-editorial text-3xl font-bold text-foreground">
            Join AI Tutor
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Set up your account with offline security-question recovery.
          </p>
        </div>

        <Card className="p-6 sm:p-7 shadow-sm">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 rounded-lg border border-success/25 bg-success/10 px-4 py-3 text-sm font-medium text-success">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="signup-name">Full name</Label>
              <Input
                id="signup-name"
                icon={User}
                placeholder="Ada Lovelace"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="signup-email">Email</Label>
              <Input
                id="signup-email"
                type="email"
                icon={Mail}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="signup-password">Password</Label>
                <Input
                  id="signup-password"
                  type="password"
                  icon={LockKeyhole}
                  placeholder="Create password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="signup-confirm">Confirm password</Label>
                <Input
                  id="signup-confirm"
                  type="password"
                  icon={LockKeyhole}
                  placeholder="Re-enter password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="pt-3 border-t border-border space-y-3.5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent flex items-center gap-1.5">
                <ShieldQuestion size={14} />
                Password Recovery Question
              </p>

              <div>
                <Label htmlFor="signup-question">Security question</Label>
                <div className="relative">
                  <Select
                    id="signup-question"
                    icon={ShieldQuestion}
                    value={securityQuestion}
                    onChange={(e) => setSecurityQuestion(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Choose a security question
                    </option>
                    {securityQuestions.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </Select>
                  <ChevronDown
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                    size={15}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="signup-answer">Your answer</Label>
                <Input
                  id="signup-answer"
                  icon={LockKeyhole}
                  placeholder="Enter your recovery answer"
                  value={securityAnswer}
                  onChange={(e) => setSecurityAnswer(e.target.value)}
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading ? 'Creating account...' : 'Create account'}
              {!loading && <ArrowRight size={16} />}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </main>
    </div>
  );
};

export default SignUp;
