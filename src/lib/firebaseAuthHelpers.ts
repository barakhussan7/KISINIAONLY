export interface FirebaseClientConfigLike {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
}

export function validateFirebaseClientConfig(config: FirebaseClientConfigLike): {
  valid: boolean;
  missingFields: string[];
} {
  const requiredFields: Array<keyof FirebaseClientConfigLike> = [
    'projectId',
    'appId',
    'apiKey',
    'authDomain',
  ];
  const missingFields = requiredFields.filter((field) => {
    const val = config[field];
    return typeof val !== 'string' || val.trim().length === 0;
  });

  return {
    valid: missingFields.length === 0,
    missingFields,
  };
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function shouldFallbackToRedirectOnPopupBlocked(
  err: unknown,
  inIframe: boolean
): boolean {
  if (inIframe) return false;
  const code = (err as { code?: string })?.code || '';
  return code === 'auth/popup-blocked';
}

export function formatFirebaseAuthError(err: unknown, hostname?: string): string {
  const code = (err as { code?: string })?.code || '';
  const cleanHost = hostname?.trim();

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Enable it under Authentication -> Sign-in method, or use Continue with Google below.';
    case 'auth/unauthorized-domain':
      return cleanHost
        ? `Sign-in is not authorized on "${cleanHost}" yet. Add "${cleanHost}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`
        : 'This domain is not listed under Firebase Authentication Authorized domains.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/cancelled-popup-request':
      return 'Previous sign-in popup was cancelled. Please try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Try signing in with your original method.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Invalid email or password.';
    case 'auth/user-not-found':
      return 'No account found with that email address.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute or sign in with Google.';
    case 'auth/network-request-failed':
      return 'Network error contacting Firebase Authentication. Check your connection and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact Kisinia Restaurant support.';
    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
      return 'Firebase app authorization error. Verify your Firebase web API key and authorized domains.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign in again before completing this action.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed';
  }
}
