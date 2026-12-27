import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Check,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Save,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { getFriendlyAuthError } from '../../lib/authUtils';
import {
  deleteDeviceSession,
  listDeviceSessions,
  revokeDeviceSession,
} from '../../lib/firestoreService';
import type { AppRoute, DeviceSessionRecord } from '../../types/platform';

interface AccountSecuritySectionProps {
  onNavigate: (route: AppRoute) => void;
}

export function AccountSecuritySection({ onNavigate }: AccountSecuritySectionProps) {
  const {
    user,
    profile,
    isVerified,
    hasPasswordProvider,
    hasGoogleProvider,
    currentSessionId,
    updateProfileInfo,
    changePassword,
    resetPassword,
    deleteAccount,
    logOut,
  } = useAuth();
  const { settings, updateDraft } = useSettings();

  // Edit profile
  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [preferredModel, setPreferredModel] = useState(profile?.preferredModel ?? 'gemini-helium');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Change password
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  // Sessions
  const [sessions, setSessions] = useState<DeviceSessionRecord[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionBusyId, setSessionBusyId] = useState('');
  const [sessionMsg, setSessionMsg] = useState('');

  // Account deletion modal/panel
  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');

  useEffect(() => {
    setDisplayName(profile?.displayName ?? user?.displayName ?? '');
    setPreferredModel(profile?.preferredModel ?? 'gemini-helium');
  }, [profile, user]);

  const loadSessions = useCallback(async () => {
    if (!user || !isVerified) {
      setSessions([]);
      return;
    }
    setSessionsLoading(true);
    try {
      const list = await listDeviceSessions(user.uid);
      setSessions(list);
    } catch {
      setSessions([]);
    } finally {
      setSessionsLoading(false);
    }
  }, [user, isVerified]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  if (!user) {
    return (
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-10 text-center space-y-3">
        <Shield className="w-8 h-8 text-[#2563EB] mx-auto" />
        <h3 className="font-display text-[19px] font-semibold text-[#0B1220]">
          Sign in to manage Account & Security
        </h3>
        <p className="text-[13.5px] text-[#64748B] max-w-[440px] mx-auto">
          Edit your profile, change your password, inspect active device sessions, sync
          notifications, or securely delete your account once signed in.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold cursor-pointer"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    if (!displayName.trim()) {
      setProfileErr('Display name cannot be empty.');
      return;
    }
    setProfileSaving(true);
    try {
      await updateProfileInfo({ displayName: displayName.trim(), preferredModel });
      setProfileMsg('Profile saved.');
    } catch (err) {
      setProfileErr(getFriendlyAuthError(err));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    setPwdMsg('');
    if (!currentPwd || !newPwd) {
      setPwdErr('Enter both your current and new password.');
      return;
    }
    if (newPwd.length < 8) {
      setPwdErr('New password must be at least 8 characters long.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdErr('New password and confirmation do not match.');
      return;
    }
    setPwdSaving(true);
    try {
      await changePassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdMsg('Password updated successfully.');
    } catch (err) {
      setPwdErr(getFriendlyAuthError(err));
    } finally {
      setPwdSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user.email) return;
    setPwdErr('');
    setPwdMsg('');
    setPwdSaving(true);
    try {
      await resetPassword(user.email);
      setPwdMsg(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setPwdErr(getFriendlyAuthError(err));
    } finally {
      setPwdSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setSessionBusyId(sessionId);
    setSessionMsg('');
    try {
      if (sessionId === currentSessionId) {
        await logOut();
        onNavigate('home');
        return;
      }
      await revokeDeviceSession(user.uid, sessionId);
      await loadSessions();
      setSessionMsg('Session revoked. That device will be signed out on its next check.');
    } catch (err) {
      setSessionMsg(getFriendlyAuthError(err));
    } finally {
      setSessionBusyId('');
    }
  };

  const handleRevokeOthers = async () => {
    setSessionBusyId('all');
    setSessionMsg('');
    try {
      const others = sessions.filter((s) => s.id !== currentSessionId && !s.revoked);
      for (const s of others) {
        await revokeDeviceSession(user.uid, s.id);
      }
      await loadSessions();
      setSessionMsg(
        others.length > 0
          ? `Revoked ${others.length} other tracked session(s).`
          : 'No other active tracked sessions found.'
      );
    } catch (err) {
      setSessionMsg(getFriendlyAuthError(err));
    } finally {
      setSessionBusyId('');
    }
  };

  const handleRemoveRevokedEntry = async (sessionId: string) => {
    setSessionBusyId(sessionId);
    try {
      await deleteDeviceSession(user.uid, sessionId);
      await loadSessions();
    } finally {
      setSessionBusyId('');
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteErr('');
    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteErr('Type DELETE in all caps to confirm permanent account deletion.');
      return;
    }
    if (hasPasswordProvider && !deletePassword) {
      setDeleteErr('Enter your current password to re-authenticate.');
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount({ password: deletePassword || undefined });
      onNavigate('home');
    } catch (err) {
      setDeleteErr(getFriendlyAuthError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Edit Profile */}
      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-[#2563EB]" />
          <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">Edit Profile</h3>
        </div>
        <p className="text-[12.5px] text-[#64748B]">
          {user.email} · {isVerified ? 'Verified' : 'Verification pending'} ·{' '}
          {profile?.plan === 'pro' ? 'Pro Plan' : 'Free Plan'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
              Display name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px]"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
              Default AI model
            </label>
            <select
              value={preferredModel}
              onChange={(e) => setPreferredModel(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13.5px] bg-white"
            >
              <option value="gemini-helium">Gemini Helium (Primary)</option>
              <option value="gemini-3.5-flash-lite">Gemini Flash Lite (Fast)</option>
            </select>
          </div>
        </div>

        {profileErr && (
          <div className="flex items-center gap-2 text-[12.5px] text-red-600">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{profileErr}</span>
          </div>
        )}
        {profileMsg && (
          <div className="flex items-center gap-2 text-[12.5px] text-[#2563EB]">
            <Check className="w-4 h-4 shrink-0" />
            <span>{profileMsg}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={profileSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{profileSaving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      </form>

      {/* 2. Change Password */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#2563EB]" />
          <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
            Change Password
          </h3>
        </div>

        {hasPasswordProvider ? (
          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="password"
                autoComplete="current-password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder="Current password"
                className="h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Confirm new password"
                className="h-10 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={pwdSaving}
                onClick={() => void handleSendResetEmail()}
                className="text-[12.5px] text-[#2563EB] hover:underline cursor-pointer"
              >
                Forgot password? Send reset link
              </button>
              <button
                type="submit"
                disabled={pwdSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
              >
                {pwdSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-3.5 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2] space-y-2 text-[13px] text-[#475569]">
            <p>
              You signed in using <strong>Google Sign-In</strong>. Manage your password directly in
              your Google Account settings.
            </p>
            <button
              type="button"
              disabled={pwdSaving}
              onClick={() => void handleSendResetEmail()}
              className="text-[12.5px] font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              Send an optional password setup email
            </button>
          </div>
        )}

        {pwdErr && (
          <div className="flex items-center gap-2 text-[12.5px] text-red-600">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pwdErr}</span>
          </div>
        )}
        {pwdMsg && (
          <div className="flex items-center gap-2 text-[12.5px] text-[#2563EB]">
            <Check className="w-4 h-4 shrink-0" />
            <span>{pwdMsg}</span>
          </div>
        )}
      </div>

      {/* 3. Manage Sessions */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-[#2563EB]" />
            <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
              Active Sessions
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {sessions.some((s) => s.id !== currentSessionId && !s.revoked) && (
              <button
                type="button"
                disabled={sessionBusyId !== ''}
                onClick={() => void handleRevokeOthers()}
                className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] font-medium text-[#334155] hover:bg-[#F6F8FC] cursor-pointer"
              >
                Revoke Other Devices
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleRevokeSession(currentSessionId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] font-medium text-[#0B1220] hover:bg-[#F6F8FC] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out This Device</span>
            </button>
          </div>
        </div>

        <p className="text-[12px] text-[#64748B]">
          Sessions are tracked in your private Firestore account record. Revoking a session flags it
          to sign out on that device&apos;s next check; full server-side OAuth refresh-token
          revocation requires changing your password or Google Account security settings.
        </p>

        {!isVerified ? (
          <p className="text-[12.5px] text-[#64748B]">
            Verify your email to view and manage tracked device sessions.
          </p>
        ) : sessionsLoading ? (
          <div className="py-4 flex items-center gap-2 text-[13px] text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
            <span>Loading sessions...</span>
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-[12.5px] text-[#64748B]">No tracked sessions recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[#EEF2F8] border border-[#E2E8F2] rounded-lg">
            {sessions.map((sess) => {
              const isCurrent = sess.id === currentSessionId;
              return (
                <li
                  key={sess.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#0B1220] flex items-center gap-2">
                      <span>
                        {sess.deviceLabel} · {sess.browserLabel}
                      </span>
                      {isCurrent && (
                        <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">
                          This device
                        </span>
                      )}
                      {sess.revoked && (
                        <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-red-700">
                          Revoked
                        </span>
                      )}
                    </div>
                    <div className="text-[11.5px] text-[#64748B] mt-0.5">
                      Last active: {new Date(sess.lastActiveAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!sess.revoked ? (
                      <button
                        type="button"
                        disabled={sessionBusyId === sess.id}
                        onClick={() => void handleRevokeSession(sess.id)}
                        className="px-2.5 py-1 rounded border border-[#CBD5E1] text-[12px] text-[#334155] hover:bg-[#F6F8FC] cursor-pointer"
                      >
                        {isCurrent ? 'Sign Out' : 'Revoke'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={sessionBusyId === sess.id}
                        onClick={() => void handleRemoveRevokedEntry(sess.id)}
                        className="p-1.5 rounded text-[#94A3B8] hover:text-red-600 cursor-pointer"
                        title="Remove entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {sessionMsg && <div className="text-[12.5px] text-[#2563EB]">{sessionMsg}</div>}
      </div>

      {/* 4. Notification Preferences (persisted with Settings Save) */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#2563EB]" />
          <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
            Notification Preferences
          </h3>
        </div>
        <p className="text-[12px] text-[#64748B]">
          Saved with your cloud preferences using the Save Changes button below.
        </p>
        <div className="divide-y divide-[#EEF2F8]">
          {(
            [
              {
                key: 'securityAlerts',
                label: 'Security & sign-in alerts',
                desc: 'Password changes, session revocations, and verification notices',
              },
              {
                key: 'projectActivity',
                label: 'Project & team activity',
                desc: 'Comments, status changes, and shared project updates',
              },
              {
                key: 'billingReceipts',
                label: 'Billing & invoice receipts',
                desc: 'Subscription status changes and downloadable invoice notices',
              },
              {
                key: 'productUpdates',
                label: 'Product updates & new tools',
                desc: 'Announcements for new NEXORA AI studios and capabilities',
              },
              {
                key: 'weeklyDigest',
                label: 'Weekly workspace digest',
                desc: 'Optional summary of saved projects and conversations',
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="py-3 flex items-center justify-between gap-4 cursor-pointer"
            >
              <div>
                <div className="text-[13.5px] font-medium text-[#0B1220]">{item.label}</div>
                <div className="text-[12px] text-[#64748B]">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={settings.notifications[item.key]}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    notifications: { ...prev.notifications, [item.key]: e.target.checked },
                  }))
                }
                className="w-4 h-4 accent-[#2563EB] shrink-0"
              />
            </label>
          ))}
        </div>
      </div>

      {/* 5. Danger Zone: Secure Account Deletion */}
      <div className="bg-red-50/50 border border-red-200 rounded-xl p-5 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-[16px] font-semibold text-red-700 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Delete Account</span>
            </h3>
            <p className="text-[12.5px] text-red-700/80 mt-0.5">
              Permanently deletes your profile, saved preferences, sessions, projects, published
              sites, and chat history after re-authentication. Financial order records remain
              immutable for audit integrity.
            </p>
          </div>
          {!showDeletePanel && (
            <button
              type="button"
              onClick={() => setShowDeletePanel(true)}
              className="px-3.5 py-2 rounded-lg border border-red-300 bg-white text-red-700 text-[12.5px] font-semibold hover:bg-red-50 shrink-0 cursor-pointer"
            >
              Delete Account...
            </button>
          )}
        </div>

        {showDeletePanel && (
          <div className="p-4 rounded-lg bg-white border border-red-200 space-y-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#0B1220] mb-1">
                Type <span className="font-mono text-red-700">DELETE</span> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] font-mono text-[13px]"
              />
            </div>

            {hasPasswordProvider && (
              <div>
                <label className="block text-[12px] font-semibold text-[#0B1220] mb-1">
                  Enter current password to re-authenticate
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] text-[13px]"
                />
              </div>
            )}

            {!hasPasswordProvider && hasGoogleProvider && (
              <p className="text-[12px] text-[#475569]">
                Clicking delete will open a Google Sign-In popup to verify your identity before
                permanent deletion.
              </p>
            )}

            {deleteErr && (
              <div className="flex items-center gap-2 text-[12.5px] text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteErr}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeletePanel(false);
                  setDeleteConfirmText('');
                  setDeletePassword('');
                  setDeleteErr('');
                }}
                className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-[12.5px] font-medium text-[#334155] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteAccount()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[12.5px] font-semibold disabled:opacity-60 cursor-pointer"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{deleting ? 'Deleting...' : 'Permanently Delete Account'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
