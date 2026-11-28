import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell';
import { Card } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useTheme } from '../context/useTheme';

const Profile = () => {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [profileForm, setProfileForm] = useState({ name: '', email: '' });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    const fetchProfile = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${API_URL}/api/profile/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        const data = await res.json();

        if (!res.ok) {
          setError(data.message || 'Failed to load profile');
          return;
        }

        const user = data.user;
        setUserName(user.name || '');
        setUserEmail(user.email || '');
        setProfileForm({ name: user.name || '', email: user.email || '' });
      } catch (err) {
        setError(err.message || 'Network error while loading profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [API_URL, navigate]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!profileForm.name || !profileForm.email) {
      setError('Name and email are required');
      return;
    }

    try {
      setSavingProfile(true);
      const token = localStorage.getItem('token');

      const res = await fetch(`${API_URL}/api/profile/me`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(profileForm),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Failed to update profile');
        return;
      }

      setUserName(data.user.name);
      setUserEmail(data.user.email);
      localStorage.setItem('user', JSON.stringify(data.user));
      setMessage('Profile updated successfully');
    } catch (err) {
      setError(err.message || 'Network error while updating profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setError('All password fields are required');
      return;
    }

    try {
      setSavingPassword(true);
      const token = localStorage.getItem('token');

      const res = await fetch(`${API_URL}/api/profile/me/password`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(passwordForm),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Failed to change password');
        return;
      }

      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMessage('Password changed successfully');
    } catch (err) {
      setError(err.message || 'Network error while changing password');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AppShell userName={userName} mainClassName="max-w-4xl">
      <div className="mb-8">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary mb-1.5">
          Account &amp; Preferences
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
          Profile Settings
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your student identity, password, and studio theme.
        </p>
      </div>

      {loading ? (
        <Card className="p-8 flex items-center justify-center">
          <div className="size-8 border-2 border-primary/25 border-t-primary rounded-full animate-spin" />
        </Card>
      ) : (
        <div className="space-y-6">
          {(message || error) && (
            <div
              role="alert"
              className={`px-4 py-3 rounded-xl border text-sm font-medium ${
                error
                  ? 'bg-destructive/10 border-destructive/25 text-destructive'
                  : 'bg-success/10 border-success/25 text-success'
              }`}
            >
              {error || message}
            </div>
          )}

          <Card className="overflow-hidden">
            <div className="flex border-b border-border px-2">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`px-5 py-3.5 text-sm font-semibold transition-colors border-b-2 ${
                  activeTab === 'profile'
                    ? 'text-primary border-primary'
                    : 'text-muted-foreground border-transparent hover:text-foreground'
                }`}
              >
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('password')}
                className={`px-5 py-3.5 text-sm font-semibold transition-colors border-b-2 ${
                  activeTab === 'password'
                    ? 'text-primary border-primary'
                    : 'text-muted-foreground border-transparent hover:text-foreground'
                }`}
              >
                Change Password
              </button>
            </div>

            <div className="p-6">
              {activeTab === 'profile' && (
                <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-xl">
                  <div>
                    <Label htmlFor="profile-name">Full Name</Label>
                    <Input
                      id="profile-name"
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      placeholder="Your name"
                    />
                  </div>

                  <div>
                    <Label htmlFor="profile-email">Email Address</Label>
                    <Input
                      id="profile-email"
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      placeholder="Your email"
                    />
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <Button type="submit" variant="primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => navigate('/dashboard')}>
                      Back to Dashboard
                    </Button>
                  </div>
                </form>
              )}

              {activeTab === 'password' && (
                <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-xl">
                  <div>
                    <Label htmlFor="current-password">Current Password</Label>
                    <Input
                      id="current-password"
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                      }
                      placeholder="Current password"
                    />
                  </div>

                  <div>
                    <Label htmlFor="new-password">New Password</Label>
                    <Input
                      id="new-password"
                      type="password"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                      }
                      placeholder="New password"
                    />
                  </div>

                  <div>
                    <Label htmlFor="confirm-password">Confirm New Password</Label>
                    <Input
                      id="confirm-password"
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                      }
                      placeholder="Confirm new password"
                    />
                  </div>

                  <div className="pt-2">
                    <Button type="submit" variant="primary" disabled={savingPassword}>
                      {savingPassword ? 'Changing...' : 'Change Password'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </Card>

          {/* Theme Preference + Summary */}
          <div className="grid sm:grid-cols-2 gap-5">
            <Card className="p-6">
              <h2 className="text-base font-bold text-foreground mb-1">Appearance</h2>
              <p className="text-xs text-muted-foreground mb-4">
                Choose your preferred studio contrast.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-all ${
                    theme === 'light'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Sun size={14} />
                  Light Paper
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-all ${
                    theme === 'dark'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Moon size={14} />
                  Dark Carbon
                </button>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-base font-bold text-foreground mb-3">Current Account Info</h2>
              <div className="space-y-2 text-sm">
                <p className="text-foreground">
                  <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mr-2">
                    Name:
                  </span>
                  {userName || 'N/A'}
                </p>
                <p className="text-foreground">
                  <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mr-2">
                    Email:
                  </span>
                  {userEmail || 'N/A'}
                </p>
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
};

export default Profile;
