import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Camera,
  Check,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Send,
  ShieldAlert,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { authApi } from '../api/authApi';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, getInitials, resolveMediaUrl } from '../utils/helpers';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type SectionKey = 'profile' | 'email' | 'security';

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSection, setActiveSection] = useState<SectionKey>('profile');

  // Profile state
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Email change state
  const [newEmail, setNewEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [requestingEmailChange, setRequestingEmailChange] = useState(false);
  const [cancellingEmailChange, setCancellingEmailChange] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Security: password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Security: Danger Zone state
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
    }
  }, [user]);

  if (!user) return null;

  const avatarSrc = resolveMediaUrl(user.avatar_url);
  const joinedDate = new Date(user.created_at).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const passwordChecks = {
    length: newPassword.length >= 8,
    letter: /[a-zA-Z]/.test(newPassword),
    number: /\d/.test(newPassword),
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProfileError(null);
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setProfileError('Please select a JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileError('Image must be 5 MB or smaller.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const updatedUser = await authApi.uploadAvatar(file);
      setUser(updatedUser);
      toast.success('Profile photo updated.');
    } catch (err) {
      setProfileError(extractApiError(err, 'Failed to upload profile photo.').message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setProfileError(null);
    setRemovingAvatar(true);
    try {
      const updatedUser = await authApi.removeAvatar();
      setUser(updatedUser);
      toast.success('Profile photo removed.');
    } catch (err) {
      setProfileError(extractApiError(err, 'Failed to remove profile photo.').message);
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    const cleaned = fullName.trim();
    if (cleaned.length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }

    setSavingName(true);
    try {
      const updatedUser = await authApi.updateMe({ full_name: cleaned });
      setUser(updatedUser);
      toast.success('Display name updated.');
    } catch (err) {
      setProfileError(extractApiError(err, 'Failed to update profile.').message);
    } finally {
      setSavingName(false);
    }
  };

  const handleRequestEmailChange = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError(null);

    const cleanedEmail = newEmail.trim().toLowerCase();
    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setEmailError('Please enter a valid new email address.');
      return;
    }
    if (cleanedEmail === user.email.toLowerCase()) {
      setEmailError('New email must be different from your current email address.');
      return;
    }
    if (!emailCurrentPassword) {
      setEmailError('Please enter your current password to confirm this change.');
      return;
    }

    setRequestingEmailChange(true);
    try {
      const updatedUser = await authApi.requestEmailChange({
        new_email: cleanedEmail,
        current_password: emailCurrentPassword,
      });
      setUser(updatedUser);
      setNewEmail('');
      setEmailCurrentPassword('');
      toast.success(`Verification link sent to ${cleanedEmail}.`);
    } catch (err) {
      setEmailError(extractApiError(err, 'Unable to request email change.').message);
    } finally {
      setRequestingEmailChange(false);
    }
  };

  const handleCancelEmailChange = async () => {
    setEmailError(null);
    setCancellingEmailChange(true);
    try {
      const updatedUser = await authApi.cancelEmailChange();
      setUser(updatedUser);
      toast.info('Pending email change cancelled.');
    } catch (err) {
      setEmailError(
        extractApiError(err, 'Unable to cancel pending email change.').message
      );
    } finally {
      setCancellingEmailChange(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (!passwordChecks.length || !passwordChecks.letter || !passwordChecks.number) {
      setPasswordError(
        'New password must be at least 8 characters with at least one letter and one number.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      toast.success(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(extractApiError(err, 'Unable to change password.').message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Please type DELETE in all caps to confirm.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Please enter your current password.');
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await authApi.deleteAccount({ password: deletePassword });
      logout();
      toast.success(res.message);
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(extractApiError(err, 'Unable to delete account.').message);
    } finally {
      setDeletingAccount(false);
    }
  };

  const navItems: Array<{
    key: SectionKey;
    label: string;
    description: string;
    icon: typeof UserIcon;
  }> = [
    {
      key: 'profile',
      label: 'Profile & Avatar',
      description: 'Photo and display name',
      icon: UserIcon,
    },
    {
      key: 'email',
      label: 'Email Address',
      description: 'Update & verify email',
      icon: Mail,
    },
    {
      key: 'security',
      label: 'Security & Danger Zone',
      description: 'Password & account deletion',
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Account Preferences
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Account Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your profile identity, verified email address, password, and account
            data.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Settings Navigation */}
          <aside className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs lg:sticky lg:top-22 lg:col-span-4">
            <nav className="space-y-1">
              {navItems.map(({ key, label, description, icon: Icon }) => {
                const isActive = activeSection === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveSection(key)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left transition ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        isActive
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">{label}</span>
                        {key === 'email' && user.pending_email && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-400">{description}</p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Settings Panels */}
          <div className="space-y-6 lg:col-span-8">
            {/* PROFILE SECTION */}
            {activeSection === 'profile' && (
              <>
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                  <h2 className="text-base font-bold text-slate-900">Profile Photo</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Upload a JPEG, PNG, or WEBP avatar (max 5 MB). Old photos are
                    automatically removed from disk.
                  </p>

                  {profileError && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <span>{profileError}</span>
                    </div>
                  )}

                  <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                    <div className="relative shrink-0">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={user.full_name}
                          className="h-24 w-24 rounded-2xl object-cover ring-2 ring-slate-100 shadow-sm"
                        />
                      ) : (
                        <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-indigo-100 text-2xl font-bold text-indigo-700 ring-2 ring-slate-100 shadow-sm">
                          {getInitials(user.full_name)}
                        </div>
                      )}
                      {uploadingAvatar && (
                        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-900/50">
                          <Loader2 className="h-6 w-6 animate-spin text-white" />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleAvatarChange}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingAvatar || removingAvatar}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                      >
                        <Camera className="h-4 w-4" />
                        {avatarSrc ? 'Change photo' : 'Upload photo'}
                      </button>
                      {avatarSrc && (
                        <button
                          type="button"
                          onClick={handleRemoveAvatar}
                          disabled={uploadingAvatar || removingAvatar}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50 disabled:opacity-60"
                        >
                          {removingAvatar ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                          Remove photo
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                  <h2 className="text-base font-bold text-slate-900">Display Name</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Shown in your workspace greeting and top navigation bar.
                  </p>

                  <form onSubmit={handleSaveName} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="settings-full-name"
                        className="mb-1.5 block text-sm font-medium text-slate-700"
                      >
                        Full name
                      </label>
                      <input
                        id="settings-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                      <span className="text-xs text-slate-400">
                        Member since {joinedDate}
                      </span>
                      <button
                        type="submit"
                        disabled={savingName || fullName.trim() === user.full_name}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {savingName && <Loader2 className="h-4 w-4 animate-spin" />}
                        Save changes
                      </button>
                    </div>
                  </form>
                </section>
              </>
            )}

            {/* EMAIL SECTION */}
            {activeSection === 'email' && (
              <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900">Email Address</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Changing your email sends a 1-hour verification link to the new address.
                  Your current email remains active until confirmed.
                </p>

                {emailError && (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{emailError}</span>
                  </div>
                )}

                <div className="mt-5">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Current verified email
                  </p>
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
                    <span className="truncate font-medium">{user.email}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  </div>
                </div>

                {user.pending_email && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                    <div className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="flex-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                          Pending verification
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-amber-950">
                          {user.pending_email}
                        </p>
                        <p className="mt-1 text-xs text-amber-700">
                          Check this inbox and open the confirmation link within 1 hour.
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={handleCancelEmailChange}
                        disabled={cancellingEmailChange}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
                      >
                        {cancellingEmailChange && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Cancel pending change
                      </button>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleRequestEmailChange}
                  className="mt-5 space-y-4 border-t border-slate-100 pt-5"
                >
                  <div>
                    <label
                      htmlFor="settings-new-email"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      New email address
                    </label>
                    <input
                      id="settings-new-email"
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="new.email@example.com"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-email-password"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Current password
                    </label>
                    <input
                      id="settings-email-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={emailCurrentPassword}
                      onChange={(e) => setEmailCurrentPassword(e.target.value)}
                      placeholder="Confirm your password"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={requestingEmailChange}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {requestingEmailChange ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {requestingEmailChange ? 'Sending...' : 'Send verification link'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* SECURITY & DANGER ZONE SECTION */}
            {activeSection === 'security' && (
              <>
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-indigo-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      Change Password
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Use at least 8 characters including a letter and a number.
                  </p>

                  {passwordError && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <span>{passwordError}</span>
                    </div>
                  )}

                  <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="settings-current-password"
                        className="mb-1.5 block text-sm font-medium text-slate-700"
                      >
                        Current password
                      </label>
                      <input
                        id="settings-current-password"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="settings-new-password"
                          className="block text-sm font-medium text-slate-700"
                        >
                          New password
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPasswords((prev) => !prev)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
                        >
                          {showPasswords ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" /> Hide
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" /> Show
                            </>
                          )}
                        </button>
                      </div>
                      <input
                        id="settings-new-password"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        {[
                          { ok: passwordChecks.length, label: '8+ characters' },
                          { ok: passwordChecks.letter, label: '1 letter' },
                          { ok: passwordChecks.number, label: '1 number' },
                        ].map((rule) => (
                          <span
                            key={rule.label}
                            className={`inline-flex items-center gap-1 ${
                              rule.ok ? 'font-medium text-emerald-600' : 'text-slate-400'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            {rule.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="settings-confirm-password"
                        className="mb-1.5 block text-sm font-medium text-slate-700"
                      >
                        Confirm new password
                      </label>
                      <input
                        id="settings-confirm-password"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                        Update password
                      </button>
                    </div>
                  </form>
                </section>

                {/* Danger Zone Card */}
                <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-base font-bold text-rose-900">Danger Zone</h2>
                      <p className="mt-1 text-sm leading-relaxed text-rose-700">
                        Permanently delete your account alongside all tasks, categories,
                        auth tokens, and uploaded images. This action cannot be undone.
                      </p>

                      {!showDeleteForm ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowDeleteForm(true);
                            setDeleteError(null);
                          }}
                          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-600 hover:text-white"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete my account
                        </button>
                      ) : (
                        <form
                          onSubmit={handleDeleteAccount}
                          className="mt-5 max-w-md space-y-3.5 rounded-xl border border-rose-200 bg-white p-4"
                        >
                          {deleteError && (
                            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                              <span>{deleteError}</span>
                            </div>
                          )}

                          <div>
                            <label
                              htmlFor="settings-delete-confirm"
                              className="mb-1 block text-xs font-medium text-slate-700"
                            >
                              Type <span className="font-bold text-rose-700">DELETE</span>{' '}
                              to confirm
                            </label>
                            <input
                              id="settings-delete-confirm"
                              type="text"
                              value={deleteConfirmText}
                              onChange={(e) => setDeleteConfirmText(e.target.value)}
                              placeholder="DELETE"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="settings-delete-password"
                              className="mb-1 block text-xs font-medium text-slate-700"
                            >
                              Current password
                            </label>
                            <input
                              id="settings-delete-password"
                              type="password"
                              autoComplete="current-password"
                              value={deletePassword}
                              onChange={(e) => setDeletePassword(e.target.value)}
                              placeholder="Enter your password"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                            />
                          </div>

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              disabled={deletingAccount}
                              onClick={() => {
                                setShowDeleteForm(false);
                                setDeleteConfirmText('');
                                setDeletePassword('');
                                setDeleteError(null);
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={
                                deletingAccount ||
                                deleteConfirmText.trim() !== 'DELETE' ||
                                !deletePassword
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {deletingAccount && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              Permanently delete account
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
