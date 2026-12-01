import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { KISINIA_LOGO_URL } from '../data/seedData';
import { useStore } from '../context/StoreContext';

export const AuthModal: React.FC = () => {
  const {
    t,
    openAuthModal,
    authModalMode,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    platformSettings,
  } = useStore();

  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('+255 ');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    setAuthError(null);
    if (authModalMode !== 'login') {
      setAuthNotice(null);
    }
  }, [authModalMode]);

  if (!authModalMode) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      if (authModalMode === 'login') {
        await signInWithEmail(authEmail, authPassword);
      } else if (authModalMode === 'signup') {
        await signUpWithEmail({
          fullName: authName,
          email: authEmail,
          phone: authPhone,
          password: authPassword,
          role: 'CUSTOMER',
        });
      } else if (authModalMode === 'reset') {
        const targetEmail = authEmail.trim();
        await sendPasswordReset(targetEmail);
        setAuthNotice(
          `Password reset link sent to ${targetEmail}. Check your inbox or spam folder.`
        );
        openAuthModal('login', 'CUSTOMER');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle('CUSTOMER');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#171414]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant shadow-2xl max-w-md w-full p-5 sm:p-8 flex flex-col gap-5 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="rounded-lg bg-[#38251F] p-1.5 border border-[#E8B8BC]/30 shrink-0">
              <img
                src={platformSettings.platformLogo || KISINIA_LOGO_URL}
                alt="Kisinia Restaurant"
                className="h-9 w-auto object-contain rounded"
              />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <h2 id="auth-modal-title" className="font-headline text-headline-sm text-[#171414]">
                {authModalMode === 'login'
                  ? t.auth.signInTitle
                  : authModalMode === 'signup'
                  ? t.auth.signUpTitle
                  : t.auth.resetTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAuthNotice(null);
              openAuthModal(null);
            }}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-light-surface-container-low text-[#5E4E4A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {authNotice && (
          <div
            role="status"
            className="p-3 rounded-lg bg-[#E6F4EC] text-[#175B38] border border-[#1E7E4E]/30 font-body text-body-sm"
          >
            {authNotice}
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm"
          >
            {authError}
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="flex flex-col gap-4">
          {authModalMode === 'signup' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#171414]">
                {t.auth.fullName}
              </span>
              <input
                type="text"
                required
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                placeholder="e.g. Amina Mwinyi"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
              />
            </label>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-[#171414]">{t.auth.email}</span>
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="you@example.co.tz"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
            />
          </label>

          {authModalMode === 'signup' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#171414]">{t.auth.phone}</span>
              <input
                type="tel"
                required
                value={authPhone}
                onChange={(e) => setAuthPhone(e.target.value)}
                placeholder="+255 714 555 019"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md tabular-nums focus:bg-white focus:border-[#38251F] focus:outline-none"
              />
            </label>
          )}

          {authModalMode !== 'reset' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#171414]">
                {t.auth.password}
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors disabled:opacity-50"
          >
            {authBusy
              ? t.auth.pleaseWait
              : authModalMode === 'login'
              ? t.auth.signIn
              : authModalMode === 'signup'
              ? t.auth.createAccount
              : t.auth.sendResetLink}
          </button>
        </form>

        {authModalMode !== 'reset' && (
          <>
            <div className="flex items-center gap-3 text-light-on-surface-variant text-body-sm">
              <span className="h-px flex-1 bg-light-outline-variant" />
              <span>{t.auth.or}</span>
              <span className="h-px flex-1 bg-light-outline-variant" />
            </div>
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleAuth}
              className="w-full py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-lg text-[#171414] hover:bg-light-surface-container transition-colors"
            >
              {t.auth.continueGoogle}
            </button>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-light-on-surface-variant pt-1">
          {authModalMode === 'login' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  openAuthModal('reset', 'CUSTOMER');
                }}
                className="hover:text-[#38251F]"
              >
                {t.auth.forgotPassword}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  openAuthModal('signup', 'CUSTOMER');
                }}
                className="text-[#38251F] font-semibold hover:underline"
              >
                {t.auth.createAccount}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                openAuthModal('login', 'CUSTOMER');
              }}
              className="text-[#38251F] font-semibold hover:underline"
            >
              {t.auth.alreadyHaveAccount}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
