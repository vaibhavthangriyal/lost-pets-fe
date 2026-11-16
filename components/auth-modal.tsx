'use client';
import { useState } from 'react';
import { api, User } from '../lib/api';
import { ErrorMessage, Modal } from './shared';

export function AuthModal({ onClose, onSignIn }: { onClose: () => void; onSignIn: (token: string, user: User) => void }) {
  const [mode, setMode] = useState<'email' | 'sms'>('email'); const [email, setEmail] = useState(''); const [phoneNumber, setPhoneNumber] = useState(''); const [name, setName] = useState(''); const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email'); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const identity = mode === 'email' ? { email } : { phoneNumber, ...(email.trim() ? { email } : {}) };
      if (step === 'email') { const result = await api<{ channel: 'email' | 'sms' }>('/auth/otp/request', { method: 'POST', body: { channel: mode, ...identity } }); setMode(result.channel); setStep('code'); }
      else { const result = await api<{ accessToken: string; user: User }>('/auth/otp/verify', { method: 'POST', body: { channel: mode, ...identity, code, displayName: name } }); onSignIn(result.accessToken, result.user); }
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return <Modal title={step === 'email' ? 'Welcome to Pawprint' : 'Check your code'} subtitle={step === 'email' ? 'Sign in to help pets find their way home.' : `Enter the six-digit code sent to ${mode === 'email' ? email : phoneNumber}.`} onClose={onClose}>
    <form className="form" onSubmit={submit}><ErrorMessage message={error}/>{step === 'email' ? <>{mode === 'email' ? <label>Email address<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label> : <><label>Phone number<input type="tel" required pattern="\+[1-9][0-9]{7,14}" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} placeholder="+14155552671" /></label><label>Fallback email (optional)<input type="email" maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label></>}<button className="text-button" type="button" onClick={() => { setMode(mode === 'email' ? 'sms' : 'email'); setError(''); }}>{mode === 'email' ? 'Use SMS instead' : 'Use email instead'}</button></> : <><label>Verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} placeholder="000000" /></label><label>Display name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="How should we call you?" /></label><button className="text-button" type="button" onClick={() => { setStep('email'); setError(''); }}>Change contact or request another code</button></>}
      <button className="button primary wide" disabled={busy}>{busy ? 'Please wait...' : step === 'email' ? 'Send verification code' : 'Sign in'}</button><p className="form-note">Your contact details are never shown publicly. SMS requires a phone number in international E.164 format.</p>
    </form>
  </Modal>;
}
