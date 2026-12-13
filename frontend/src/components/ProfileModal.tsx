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
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { authApi } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, getInitials, resolveMediaUrl } from '../utils/helpers';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type TabKey = 'profile' | 'email' | 'security';

export default function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('profile');

  // Profile tab state
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Email tab state
  const [newEmail, setNewEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [requestingEmailChange, setRequestingEmailChange] = useState(false);
  const [cancellingEmailChange, setCancellingEmailChange] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Security tab: Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Security tab: Danger Zone (Delete Account) state
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && user) {
      setFullName(user.full_name);
      setProfileError(null);

      setNewEmail('');
      setEmailCurrentPassword('');
      setEmailError(null);

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError(null);

      setShowDeleteForm(false);
      setDeleteConfirmText('');
      setDeletePassword('');
      setDeleteError(null);
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingAccount) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, deletingAccount, onClose]);

  if (!isOpen || !user) return null;

  const avatarSrc = resolveMediaUrl(user.avatar_url);
  const joinedDate = new Date(user.created_at).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const passwordChecks = {
    length: newPassword.length >= 8,
    letter: /[a-zA-Z]/.test(newPassword),
    number: /\d/.test(newPassword),
  };

  // --- Profile Handlers ---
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
      toast.success('Profile updated.');
    } catch (err) {
      setProfileError(extractApiError(err, 'Failed to update profile.').message);
    } finally {
      setSavingName(false);
    }
  };

  // --- Email Change Handlers ---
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
      setEmailError(
        extractApiError(err, 'Unable to request email change.').message
      );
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

  // --- Security Handlers ---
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
      onClose();
      logout();
      toast.success(res.message);
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(extractApiError(err, 'Unable to delete account.').message);
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!deletingAccount) onClose();
      }}
    >
      <div
        className="animate-modal-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Account Settings</h2>
            <p className="text-xs text-slate-500">
              Manage your profile, email address, password, and account data.
            </p>
          </div>
          <button
            type="button"
            disabled={deletingAccount}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-100 bg-slate-50/70 px-6 pt-3">
          {(
            [
              { key: 'profile', label: 'Profile', icon: UserIcon },
              { key: 'email', label: 'Email', icon: Mail },
              { key: 'security', label: 'Security', icon: KeyRound },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-2 border-b-2 px-3 pb-2.5 text-sm font-semibold transition ${
                activeTab === key
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {key === 'email' && user.pending_email && (
                <span className="h-2 w-2 rounded-full bg-amber-500" />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6">
          {/* PROFILE TAB */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              {profileError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{profileError}</span>
                </div>
              )}

              {/* Avatar Section */}
              <div className="flex flex-col items-start gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
                <div className="relative shrink-0">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={user.full_name}
                      className="h-20 w-20 rounded-2xl object-cover ring-2 ring-white shadow-sm"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-indigo-100 text-xl font-bold text-indigo-700 ring-2 ring-white shadow-sm">
                      {getInitials(user.full_name)}
                    </div>
                  )}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-900/50">
                      <Loader2 className="h-6 w-6 animate-spin text-white" />
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-slate-900">Profile Photo</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    JPEG, PNG, or WEBP up to 5 MB.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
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
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {avatarSrc ? 'Change photo' : 'Upload photo'}
                    </button>
                    {avatarSrc && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        disabled={uploadingAvatar || removingAvatar}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:border-rose-200 hover:bg-rose-50 disabled:opacity-60"
                      >
                        {removingAvatar ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Name Form */}
              <form onSubmit={handleSaveName} className="space-y-4">
                <div>
                  <label
                    htmlFor="profile-full-name"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Full name
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-sm font-medium text-slate-700">
                      Email address
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveTab('email')}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                    >
                      Change email
                    </button>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
                    <span className="truncate">{user.email}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">
                    Member since {joinedDate}
                  </p>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Close
                  </button>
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
            </div>
          )}

          {/* EMAIL TAB */}
          {activeTab === 'email' && (
            <div className="space-y-5">
              {emailError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{emailError}</span>
                </div>
              )}

              <div>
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
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                          Pending verification
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-amber-950">
                          {user.pending_email}
                        </p>
                        <p className="mt-1 text-xs text-amber-700">
                          Open the confirmation link sent to this inbox within 1 hour.
                          Your current email stays active until confirmed.
                        </p>
                      </div>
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

              <form onSubmit={handleRequestEmailChange} className="space-y-4">
                <div>
                  <label
                    htmlFor="new-email-address"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    New email address
                  </label>
                  <input
                    id="new-email-address"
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
                    htmlFor="email-change-password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Current password
                  </label>
                  <input
                    id="email-change-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={emailCurrentPassword}
                    onChange={(e) => setEmailCurrentPassword(e.target.value)}
                    placeholder="Confirm your password"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Close
                  </button>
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
            </div>
          )}

          {/* SECURITY TAB */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              {/* Change Password Form */}
              <form onSubmit={handleChangePassword} className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Change Password</h3>

                {passwordError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{passwordError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="current-password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Current password
                  </label>
                  <input
                    id="current-password"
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
                      htmlFor="new-password"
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
                    id="new-password"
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
                    htmlFor="confirm-new-password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div className="flex justify-end">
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

              {/* Danger Zone */}
              <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-bold text-rose-900">Danger Zone</h3>
                    <p className="mt-1 text-xs leading-relaxed text-rose-700">
                      Permanently delete your account, all tasks, categories, and
                      uploaded images. This action cannot be undone.
                    </p>

                    {!showDeleteForm ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDeleteForm(true);
                          setDeleteError(null);
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-600 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete my account
                      </button>
                    ) : (
                      <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3">
                        {deleteError && (
                          <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-medium text-rose-700">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                            <span>{deleteError}</span>
                          </div>
                        )}

                        <div>
                          <label
                            htmlFor="delete-confirm-text"
                            className="mb-1 block text-xs font-medium text-rose-900"
                          >
                            Type <span className="font-bold">DELETE</span> to confirm
                          </label>
                          <input
                            id="delete-confirm-text"
                            type="text"
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            placeholder="DELETE"
                            className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="delete-account-password"
                            className="mb-1 block text-xs font-medium text-rose-900"
                          >
                            Current password
                          </label>
                          <input
                            id="delete-account-password"
                            type="password"
                            autoComplete="current-password"
                            value={deletePassword}
                            onChange={(e) => setDeletePassword(e.target.value)}
                            placeholder="Enter your password"
                            className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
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
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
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
                            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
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
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
