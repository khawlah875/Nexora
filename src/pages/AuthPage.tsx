import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getFriendlyAuthError,
  validateEmailAddress,
  validatePasswordForSignUp,
} from '../lib/authUtils';
import type { AppRoute } from '../types/platform';
import { NexoraLogo } from '../components/NexoraLogo';

interface AuthPageProps {
  onNavigate: (route: AppRoute) => void;
  onAuthenticated: () => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthPage({ onNavigate, onAuthenticated }: AuthPageProps) {
  const {
    user,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    resendVerificationEmail,
    refreshAuthUser,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    if (nextMode !== 'signup') {
      setConfirmPassword('');
    }
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setPendingVerificationEmail(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onAuthenticated();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');

    const emailError = validateEmailAddress(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await resetPassword(email);
        setNotice(
          `If an account exists for ${email.trim().toLowerCase()}, a password reset link has been sent. Please check your inbox and spam folder.`
        );
      } catch (err) {
        setError(getFriendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'signup') {
      const passwordError = validatePasswordForSignUp(password, confirmPassword);
      if (passwordError) {
        setError(passwordError);
        return;
      }

      setLoading(true);
      try {
        const result = await signUpWithEmail(displayName, email, password);
        if (result.needsVerification) {
          setPendingVerificationEmail(email.trim().toLowerCase());
          setNotice(
            result.verificationSent
              ? `Account created! We sent a verification link to ${email.trim().toLowerCase()}. Verify your email to unlock cloud saving.`
              : 'Account created! We could not send the verification email automatically—click Resend Verification Email below to try again.'
          );
          setPassword('');
          setConfirmPassword('');
        } else {
          setNotice('Account created successfully. Redirecting to your workspace...');
          onAuthenticated();
        }
      } catch (err) {
        setError(getFriendlyAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const result = await signInWithEmail(email, password);
      if (!result.isVerified) {
        setNotice('Signed in. Verify your email address to unlock cloud saving.');
      }
      onAuthenticated();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await resendVerificationEmail();
      setNotice(
        `Verification email sent again to ${pendingVerificationEmail ?? user?.email ?? 'your inbox'}.`
      );
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const verified = await refreshAuthUser();
      if (verified) {
        setPendingVerificationEmail(null);
        onAuthenticated();
      } else {
        setError(
          'Your email is not verified yet. Open the verification link in your inbox, then click this button again.'
        );
      }
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const heading =
    mode === 'signin'
      ? 'Sign in to NEXORA'
      : mode === 'signup'
        ? 'Create your NEXORA account'
        : 'Reset your password';

  const subtitle =
    mode === 'reset'
      ? 'Enter your account email and we will send a secure password reset link.'
      : 'Sync projects, chat history, and published sites across devices.';

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex flex-col">
      <div className="px-6 py-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#475569] hover:text-[#0B1220] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-5 pb-16">
        <div className="w-full max-w-[440px] bg-white border border-[#E2E8F2] rounded-2xl p-8 shadow-sm">
          <div className="flex justify-center mb-5">
            <NexoraLogo size={32} />
          </div>

          {pendingVerificationEmail ? (
            <div className="space-y-5">
              <div className="text-center">
                <div className="w-11 h-11 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h1 className="font-display text-[22px] font-bold text-[#0B1220]">
                  Verify your email
                </h1>
                <p className="mt-1.5 text-[14px] text-[#64748B] leading-relaxed">
                  We created your account for{' '}
                  <span className="font-medium text-[#0B1220]">{pendingVerificationEmail}</span>.
                  Open the link in your email to unlock cloud saving.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-red-700 leading-relaxed"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1D4ED8] leading-relaxed"
                >
                  {notice}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleCheckVerified}
                  className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  <span>{loading ? 'Checking status...' : 'I Have Verified My Email'}</span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResendVerification}
                  className="w-full h-11 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-60"
                >
                  Resend Verification Email
                </button>

                <button
                  type="button"
                  onClick={() => onAuthenticated()}
                  className="w-full py-2 text-[13px] font-medium text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                >
                  Continue to Dashboard
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="font-display text-[24px] font-bold text-center text-[#0B1220]">
                {heading}
              </h1>
              <p className="mt-1.5 text-[14px] text-center text-[#64748B]">{subtitle}</p>

              {mode !== 'reset' && (
                <>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogle}
                    className="mt-6 w-full h-11 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[14px] font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </button>

                  <div className="my-5 flex items-center gap-3">
                    <div className="flex-1 h-px bg-[#E2E8F2]" />
                    <span className="text-[12px] text-[#64748B]">or with email</span>
                    <div className="flex-1 h-px bg-[#E2E8F2]" />
                  </div>

                  <div className="flex p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2] mb-5">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className={`flex-1 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                        mode === 'signin' ? 'bg-white text-[#0B1220] shadow-sm' : 'text-[#64748B]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className={`flex-1 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                        mode === 'signup' ? 'bg-white text-[#0B1220] shadow-sm' : 'text-[#64748B]'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>
                </>
              )}

              <form onSubmit={handleEmailSubmit} noValidate className={`space-y-4 ${mode === 'reset' ? 'mt-6' : ''}`}>
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-display-name"
                      className="block text-[13px] font-medium text-[#334155] mb-1.5"
                    >
                      Full name
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(event) => setDisplayName(event.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-[14px] text-[#0B1220] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-[13px] font-medium text-[#334155] mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="w-full h-11 px-3.5 rounded-lg border border-[#CBD5E1] text-[14px] text-[#0B1220] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-[13px] font-medium text-[#334155]"
                      >
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-[12px] font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder={mode === 'signup' ? 'At least 6 characters' : '••••••••'}
                        className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-[#CBD5E1] text-[14px] text-[#0B1220] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-[13px] font-medium text-[#334155] mb-1.5"
                    >
                      Confirm password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        placeholder="Re-enter your password"
                        className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-[#CBD5E1] text-[14px] text-[#0B1220] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-red-700 leading-relaxed"
                  >
                    {error}
                  </div>
                )}

                {notice && (
                  <div
                    role="status"
                    className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1D4ED8] leading-relaxed"
                  >
                    {notice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {mode === 'reset' ? <KeyRound className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
                  <span>
                    {loading
                      ? 'Please wait...'
                      : mode === 'signin'
                        ? 'Sign In with Email'
                        : mode === 'signup'
                          ? 'Create Account'
                          : 'Send Password Reset Link'}
                  </span>
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full py-2 text-[13px] font-medium text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
