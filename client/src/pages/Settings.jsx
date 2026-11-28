import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { FlaskConical, LogOut, Moon, Sparkles, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAiStatus } from '../hooks/useAiStatus.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { Button } from '../components/ui/button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/card.jsx';
import { Field, Input, Select } from '../components/ui/input.jsx';
import { Segmented } from '../components/ui/misc.jsx';
import { ConfirmDialog } from '../components/ui/confirm-dialog.jsx';

function timeZones() {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['UTC'];
  }
}

export default function Settings() {
  useDocumentTitle('Settings');
  const { user, updateProfile, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const ai = useAiStatus();
  const zones = useMemo(() => timeZones(), []);
  const [profile, setProfile] = useState({
    name: user.name,
    timezone: user.timezone,
    defaultDailyMinutes: user.preferences.defaultDailyMinutes,
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const saveProfile = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!profile.name.trim()) errs.name = 'Name is required';
    const m = Number(profile.defaultDailyMinutes);
    if (!Number.isInteger(m) || m < 10 || m > 720) errs.defaultDailyMinutes = '10–720 minutes';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving('profile');
    try {
      await updateProfile({
        name: profile.name.trim(),
        timezone: profile.timezone,
        preferences: { defaultDailyMinutes: m },
      });
      toast.success('Profile saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(null);
    }
  };

  const changeTheme = async (t) => {
    setTheme(t);
    try {
      await updateProfile({ preferences: { theme: t } });
    } catch {
      /* theme still applied locally */
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword.length < 8) return setErrors({ newPassword: 'At least 8 characters' });
    setErrors({});
    setSaving('password');
    try {
      await updateProfile(pw);
      setPw({ currentPassword: '', newPassword: '' });
      toast.success('Password changed');
    } catch (err) {
      setErrors({ currentPassword: err.message });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-xl font-medium tracking-tight">Settings</h1>
        <p className="mt-1 text-[13px] text-muted">Profile, preferences and account.</p>
      </header>

      <Card>
        <CardHeader
          title="Profile"
          description="Your timezone decides what “today” means for schedules and streaks."
        />
        <CardBody>
          <form onSubmit={saveProfile} className="space-y-4">
            <Field label="Name" htmlFor="s-name" error={errors.name}>
              <Input
                id="s-name"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                maxLength={80}
              />
            </Field>
            <Field label="Email" htmlFor="s-email" hint="Email can’t be changed in this version.">
              <Input id="s-email" value={user.email} disabled />
            </Field>
            <Field
              label="Timezone"
              htmlFor="s-tz"
              hint={
                profile.timezone !== browserTz
                  ? `Your browser reports ${browserTz}.`
                  : 'Matches your browser.'
              }
            >
              <Select
                id="s-tz"
                value={profile.timezone}
                onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
              >
                {!zones.includes(profile.timezone) && (
                  <option value={profile.timezone}>{profile.timezone}</option>
                )}
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z.replaceAll('_', ' ')}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Default daily time for new goals (minutes)"
              htmlFor="s-daily"
              error={errors.defaultDailyMinutes}
            >
              <Input
                id="s-daily"
                type="number"
                min={10}
                max={720}
                step={5}
                className="w-32"
                value={profile.defaultDailyMinutes}
                onChange={(e) => setProfile({ ...profile, defaultDailyMinutes: e.target.value })}
              />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" loading={saving === 'profile'}>
                Save profile
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Appearance" description="Saved to your account and this browser." />
        <CardBody>
          <Segmented
            value={theme}
            onChange={changeTheme}
            options={[
              {
                value: 'dark',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Moon className="size-3.5" /> Dark
                  </span>
                ),
              },
              {
                value: 'light',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Sun className="size-3.5" /> Light
                  </span>
                ),
              },
            ]}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="AI"
          description="Configured on the server — API keys never reach the browser."
        />
        <CardBody className="text-[13px]">
          {ai ? (
            ai.mode === 'mock' ? (
              <p className="flex items-start gap-2 text-muted">
                <FlaskConical className="mt-0.5 size-4 shrink-0 text-warning" />
                <span>
                  <span className="font-medium text-fg">Mock mode.</span> AI features return
                  deterministic sample output, labelled as such everywhere it appears. Set{' '}
                  <code className="rounded bg-surface-2 px-1 text-xs">GEMINI_API_KEY</code> on the
                  server to use live Gemini.
                </span>
              </p>
            ) : (
              <p className="flex items-start gap-2 text-muted">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  <span className="font-medium text-fg">Live AI</span> via Gemini ({ai.model}).
                  Scheduling and recommendations are always deterministic.
                </span>
              </p>
            )
          ) : (
            <p className="text-muted">Checking…</p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Password" />
        <CardBody>
          <form onSubmit={savePassword} className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password" htmlFor="s-cur" error={errors.currentPassword}>
              <Input
                id="s-cur"
                type="password"
                autoComplete="current-password"
                value={pw.currentPassword}
                onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
              />
            </Field>
            <Field label="New password" htmlFor="s-new" error={errors.newPassword}>
              <Input
                id="s-new"
                type="password"
                autoComplete="new-password"
                value={pw.newPassword}
                onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
              />
            </Field>
            <div className="flex justify-end sm:col-span-2">
              <Button
                type="submit"
                loading={saving === 'password'}
                disabled={!pw.currentPassword || !pw.newPassword}
              >
                Change password
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Session" description="Your data stays saved — log back in any time." />
        <CardBody>
          <Button variant="danger-ghost" onClick={() => setConfirmLogout(true)}>
            <LogOut /> Log out
          </Button>
        </CardBody>
      </Card>
      <ConfirmDialog
        open={confirmLogout}
        onOpenChange={setConfirmLogout}
        title="Log out?"
        description="You’ll need to log in again on this device."
        confirmLabel="Log out"
        tone="primary"
        onConfirm={logout}
      />
    </div>
  );
}
