import { useEffect, useState } from 'react';
import { useGoogleLogin } from '@react-oauth/google';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config/api';

export default function GoogleAuthButton({ label = 'Continue with Google', onSuccessNavigate, onError }) {
  const { googleLogin } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);

  // Wake Render backend proactively when auth screen mounts
  useEffect(() => {
    fetch(`${API_URL}/api/health`).catch(() => {});
  }, []);

  const triggerGoogleLogin = useGoogleLogin({
    flow: 'implicit',
    scope: 'openid email profile',
    onSuccess: async (tokenResponse) => {
      if (!tokenResponse?.access_token) {
        setGoogleLoading(false);
        onError?.('Failed to obtain access token from Google.');
        return;
      }
      try {
        const result = await googleLogin({ accessToken: tokenResponse.access_token });
        if (result.success) {
          onSuccessNavigate?.();
        } else {
          onError?.(result.errors?.[0] || 'Google Sign-In failed. Please try again.');
        }
      } catch (err) {
        console.error('Google auth error:', err);
        onError?.('Could not reach StudyMate server. Please wait a few seconds and try again.');
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: (err) => {
      console.error('Google OAuth error:', err);
      setGoogleLoading(false);
      onError?.('Google Sign-In failed or was denied. Please try again or use email below.');
    },
    onNonOAuthError: (err) => {
      setGoogleLoading(false);
      if (err?.type === 'popup_failed_to_open') {
        onError?.('Google popup was blocked by your browser. Please allow popups for this site and retry.');
      } else {
        onError?.('Google Sign-In popup was closed before completing.');
      }
    },
  });

  const handleClick = () => {
    if (googleLoading) return;
    onError?.('');
    setGoogleLoading(true);
    triggerGoogleLogin();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={googleLoading}
      aria-label={label}
      style={{
        width: '100%',
        padding: '12px 16px',
        backgroundColor: '#ffffff',
        color: '#1f2937',
        border: '1px solid #d1d5db',
        borderRadius: '10px',
        fontSize: '15px',
        fontWeight: '600',
        cursor: googleLoading ? 'not-allowed' : 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
        transition: 'background-color 0.15s ease, box-shadow 0.15s ease',
      }}
    >
      {googleLoading ? (
        <>
          <RefreshCw className="animate-spin" style={{ width: '18px', height: '18px', color: '#3b82f6' }} />
          <span>Connecting with Google...</span>
        </>
      ) : (
        <>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
