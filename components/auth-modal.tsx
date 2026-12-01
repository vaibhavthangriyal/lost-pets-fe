'use client';
import Script from 'next/script';
import { useEffect, useRef } from 'react';
import { useState } from 'react';
import { api, User } from '../lib/api';
import { ErrorMessage, Modal } from './shared';

export function AuthModal({ onClose, onSignIn }: { onClose: () => void; onSignIn: (token: string, user: User) => void }) {
  const googleButton = useRef<HTMLDivElement>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [appleReady, setAppleReady] = useState(false);
  const [mode, setMode] = useState<'email' | 'sms'>('email'); const [email, setEmail] = useState(''); const [phoneNumber, setPhoneNumber] = useState(''); const [name, setName] = useState(''); const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email'); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    if (!googleReady || !googleButton.current || !process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || !window.google) return;
    googleButton.current.replaceChildren();
    window.google.accounts.id.initialize({ client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID, callback: async response => {
      setError(''); setBusy(true);
      try { const result = await api<{ accessToken: string; user: User }>('/auth/google', { method: 'POST', body: { credential: response.credential } }); onSignIn(result.accessToken, result.user); }
      catch (err) { setError((err as Error).message); } finally { setBusy(false); }
    } });
    window.google.accounts.id.renderButton(googleButton.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 320 });
  }, [googleReady, onSignIn]);
  useEffect(() => {
    if (!appleReady || !process.env.NEXT_PUBLIC_APPLE_CLIENT_ID || !window.AppleID) return;
    window.AppleID.auth.init({ clientId: process.env.NEXT_PUBLIC_APPLE_CLIENT_ID, scope: 'name email', redirectURI: process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI || window.location.origin, usePopup: true });
  }, [appleReady]);
  async function appleSignIn() {
    if (!window.AppleID) return;
    setError(''); setBusy(true);
    try {
      const result = await window.AppleID.auth.signIn();
      const name = result.user?.name ? [result.user.name.firstName, result.user.name.lastName].filter(Boolean).join(' ') : undefined;
      const response = await api<{ accessToken: string; user: User }>('/auth/apple', { method: 'POST', body: { credential: result.authorization.id_token, ...(name ? { displayName: name } : {}) } });
      onSignIn(response.accessToken, response.user);
    } catch (err) { setError((err as Error).message || 'Apple sign-in was cancelled.'); } finally { setBusy(false); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const identity = mode === 'email' ? { email } : { phoneNumber, ...(email.trim() ? { email } : {}) };
      if (step === 'email') { const result = await api<{ channel: 'email' | 'sms' }>('/auth/otp/request', { method: 'POST', body: { channel: mode, ...identity } }); setMode(result.channel); setStep('code'); }
      else { const result = await api<{ accessToken: string; user: User }>('/auth/otp/verify', { method: 'POST', body: { channel: mode, ...identity, code, displayName: name } }); onSignIn(result.accessToken, result.user); }
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return <Modal title={step === 'email' ? 'Welcome to Pawprint' : 'Check your code'} subtitle={step === 'email' ? 'Sign in to help pets find their way home.' : `Enter the six-digit code sent to ${mode === 'email' ? email : phoneNumber}.`} onClose={onClose}>
    <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onLoad={() => setGoogleReady(true)} onError={() => setError('Google sign-in could not load. Please use email or SMS instead.')} />
    <Script src="https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js" strategy="afterInteractive" onLoad={() => setAppleReady(true)} />
    <div className="form"><ErrorMessage message={error}/>{step === 'email' && (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_APPLE_CLIENT_ID) && <>{process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <div ref={googleButton} className="google-button" aria-label="Continue with Google"/>}{process.env.NEXT_PUBLIC_APPLE_CLIENT_ID && <button type="button" className="apple-button" onClick={appleSignIn} disabled={busy}><span aria-hidden="true"></span> Continue with Apple</button>}<div className="form-divider"><span>or continue with email or SMS</span></div></>}
      <form onSubmit={submit}>{step === 'email' ? <>{mode === 'email' ? <label>Email address<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label> : <><label>Phone number<input type="tel" required pattern="\+[1-9][0-9]{7,14}" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} placeholder="+14155552671" /></label><label>Fallback email (optional)<input type="email" maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label></>}<button className="text-button" type="button" onClick={() => { setMode(mode === 'email' ? 'sms' : 'email'); setError(''); }}>{mode === 'email' ? 'Use SMS instead' : 'Use email instead'}</button></> : <><label>Verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} placeholder="000000" /></label><label>Display name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="How should we call you?" /></label><button className="text-button" type="button" onClick={() => { setStep('email'); setError(''); }}>Change contact or request another code</button></>}
        <button className="button primary wide" disabled={busy}>{busy ? 'Please wait...' : step === 'email' ? 'Send verification code' : 'Sign in'}</button><p className="form-note">Your contact details are never shown publicly. SMS requires a phone number in international E.164 format.</p>
      </form>
    </div>
  </Modal>;
}

declare global {
  interface Window {
    google?: { accounts: { id: { initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void; renderButton: (element: HTMLElement, options: Record<string, string | number>) => void } } };
    AppleID?: { auth: { init: (options: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }) => void; signIn: () => Promise<{ authorization: { id_token: string }; user?: { name?: { firstName?: string; lastName?: string } } }> } };
  }
}
