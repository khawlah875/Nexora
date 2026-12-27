const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const MIN_PASSWORD_LENGTH = 6;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmailAddress(email: string): string | null {
  const cleaned = normalizeEmail(email);
  if (!cleaned) {
    return 'Please enter your email address.';
  }
  if (cleaned.length > 180) {
    return 'Email address must be 180 characters or fewer.';
  }
  if (!EMAIL_REGEX.test(cleaned)) {
    return 'Please enter a valid email address (for example, name@company.com).';
  }
  return null;
}

export function validatePasswordForSignUp(password: string, confirmPassword: string): string | null {
  if (!password) {
    return 'Please create a password.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (!confirmPassword) {
    return 'Please confirm your password.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match. Please re-enter them carefully.';
  }
  return null;
}

export function extractFirebaseAuthCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String((error as { code?: unknown }).code ?? '');
    if (code) return code;
  }
  const raw = error instanceof Error ? error.message : String(error);
  const match = raw.match(/auth\/[a-z0-9-]+/i);
  if (match) return match[0].toLowerCase();
  if (raw.includes('PASSWORD_LOGIN_DISABLED')) return 'auth/operation-not-allowed';
  return '';
}

export function getFriendlyAuthError(error: unknown): string {
  const code = extractFirebaseAuthCode(error);

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is currently disabled in Firebase Console. Enable it under Authentication > Sign-in method > Email/Password, or use Google Sign-In below.';
    case 'auth/invalid-email':
      return 'That email address is not valid. Please check for typos and try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Double-check your credentials or reset your password.';
    case 'auth/email-already-in-use':
      return 'An account already exists for this email address. Sign in instead or reset your password.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support for assistance.';
    case 'auth/too-many-requests':
      return 'Too many attempts in a short time. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase Authentication. Check your connection and retry.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In popup was closed before completing authentication.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup was opened. Please complete the active sign-in window.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Firebase Authentication yet. Add it under Authentication > Settings > Authorized domains.';
    case 'auth/requires-recent-login':
      return 'For security, please sign in again before completing this action.';
    default: {
      const raw = error instanceof Error ? error.message : String(error);
      const cleaned = raw.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?/i, '').trim();
      return cleaned || 'Authentication failed. Please try again.';
    }
  }
}
