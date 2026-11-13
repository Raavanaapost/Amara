'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';

export function AuthForm({ mode, next }: { mode: 'signin' | 'signup'; next: string }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const signup = mode === 'signup';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await call('POST', signup ? '/auth/signup' : '/auth/login', signup ? { displayName, email, password } : { email, password });
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
      setBusy(false);
    }
  }

  const other = signup ? '/signin' : '/signup';
  return (
    <form onSubmit={submit} className="card grid gap-4 p-6" noValidate={false}>
      {signup && (
        <label>
          <span className="label">Your name</span>
          <input className="input" autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required minLength={2} maxLength={80} />
          {fields.displayName && <span className="error-text">{fields.displayName}</span>}
        </label>
      )}
      <label>
        <span className="label">Email</span>
        <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />
        {fields.email && <span className="error-text">{fields.email}</span>}
      </label>
      <label>
        <span className="label">Password</span>
        <input
          className="input"
          type="password"
          autoComplete={signup ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={signup ? 8 : 1}
          maxLength={200}
        />
        {signup && !fields.password && <span className="hint">At least 8 characters.</span>}
        {fields.password && <span className="error-text">{fields.password}</span>}
      </label>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={busy}>
        {busy ? 'One moment…' : signup ? 'Create your account' : 'Sign in'}
      </button>
      <p className="text-center text-sm text-ink-soft">
        {signup ? 'Already have an account? ' : 'New to Amara? '}
        <Link href={`${other}?next=${encodeURIComponent(next)}`} className="font-medium text-maroon hover:underline">
          {signup ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </form>
  );
}
