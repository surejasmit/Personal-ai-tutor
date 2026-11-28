import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldQuestion,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';

const ForgotPassword = () => {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [securityQuestion, setSecurityQuestion] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email) {
      setError('Please enter your email.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password/question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'No account found with that email.');
        return;
      }

      setSecurityQuestion(data.securityQuestion);
      setStep(2);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!securityAnswer.trim()) {
      setError('Please enter your answer.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, securityAnswer }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Incorrect answer. Please try again.');
        return;
      }

      setStep(3);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, securityAnswer, newPassword }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Password reset failed.');
        return;
      }

      setStep(4);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const stepLabels = ['Email', 'Verify', 'Reset'];

  return (
    <div className="min-h-screen bg-background text-foreground editorial-grid">
      <Navbar />

      <main className="max-w-md mx-auto pt-32 pb-20 px-4 sm:px-6">
        <Card className="p-6 sm:p-7 shadow-sm">
          <div className="mb-6 flex items-center gap-3.5">
            <div className="flex items-center justify-center size-11 rounded-xl bg-primary/10 border border-primary/25 text-primary shrink-0">
              <KeyRound size={20} />
            </div>
            <div>
              <h1 className="font-editorial text-2xl font-bold text-foreground">
                {step === 4 ? 'Password updated' : 'Reset password'}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                {step === 1 && 'Enter the email you signed up with.'}
                {step === 2 && 'Answer your security question.'}
                {step === 3 && 'Choose a new password.'}
                {step === 4 && 'Your password has been updated.'}
              </p>
            </div>
          </div>

          {step < 4 && (
            <div className="flex items-center justify-center gap-1.5 mb-7">
              {stepLabels.map((label, i) => {
                const idx = i + 1;
                const isActive = step >= idx;
                const isCurrent = step === idx;
                return (
                  <div key={label} className="flex items-center gap-1.5">
                    <div
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[11px] font-semibold ${
                        isCurrent
                          ? 'bg-primary/15 text-primary border border-primary/30'
                          : isActive
                          ? 'bg-success/15 text-success border border-success/25'
                          : 'bg-secondary text-muted-foreground border border-border'
                      }`}
                    >
                      {isActive && idx < step ? <CheckCircle2 size={12} /> : <span>0{idx}</span>}
                      <span>{label}</span>
                    </div>
                    {i < stepLabels.length - 1 && (
                      <div className={`w-5 h-px ${step > idx ? 'bg-primary/50' : 'bg-border'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div>
                <Label htmlFor="forgot-email">Email address</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  icon={Mail}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Looking up...' : 'Continue'}
                {!loading && <ArrowRight size={16} />}
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleAnswerSubmit} className="space-y-4">
              <div className="rounded-lg bg-secondary/70 border border-border px-4 py-3">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary mb-1">
                  Security Question
                </p>
                <p className="text-sm font-medium text-foreground">{securityQuestion}</p>
              </div>

              <div>
                <Label htmlFor="forgot-answer">Your answer</Label>
                <Input
                  id="forgot-answer"
                  icon={ShieldQuestion}
                  placeholder="Enter your answer"
                  value={securityAnswer}
                  onChange={(e) => setSecurityAnswer(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="flex-1"
                  onClick={() => {
                    setStep(1);
                    setError('');
                    setSecurityAnswer('');
                  }}
                >
                  <ArrowLeft size={15} />
                  Back
                </Button>
                <Button type="submit" size="lg" className="flex-[2]" disabled={loading}>
                  {loading ? 'Verifying...' : 'Verify'}
                  {!loading && <ArrowRight size={16} />}
                </Button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div>
                <Label htmlFor="forgot-new-password">New password</Label>
                <Input
                  id="forgot-new-password"
                  type="password"
                  icon={LockKeyhole}
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div>
                <Label htmlFor="forgot-confirm-password">Confirm new password</Label>
                <Input
                  id="forgot-confirm-password"
                  type="password"
                  icon={LockKeyhole}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Resetting...' : 'Reset password'}
                {!loading && <ArrowRight size={16} />}
              </Button>
            </form>
          )}

          {step === 4 && (
            <div className="text-center space-y-5 py-4">
              <div className="mx-auto size-16 rounded-full bg-success/10 border border-success/25 flex items-center justify-center text-success">
                <CheckCircle2 size={30} />
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">All set!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  You can now sign in with your new password.
                </p>
              </div>
              <Button size="lg" className="w-full" onClick={() => navigate('/login')}>
                Go to Sign in
                <ArrowRight size={16} />
              </Button>
            </div>
          )}

          {step < 4 && (
            <p className="mt-6 text-sm text-center text-muted-foreground">
              Remember your password?{' '}
              <Link to="/login" className="text-primary font-semibold hover:underline">
                Sign in
              </Link>
            </p>
          )}
        </Card>
      </main>
    </div>
  );
};

export default ForgotPassword;
