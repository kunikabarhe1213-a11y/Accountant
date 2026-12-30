import { useState } from 'react';
import { api } from '../api.js';

export default function LoginPage({ onSuccess }) {
  const [email, setEmail] = useState('pavan@arthaledger.in');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email, password);
      onSuccess(res.user);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-warm flex flex-col">
      <header className="bg-light-inverse-surface text-light-inverse-on-surface border-b border-light-outline/30 px-gutter-xl h-16 flex items-center">
        <div className="max-w-7xl mx-auto w-full flex items-center gap-gutter-sm">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-primary text-light-on-primary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              account_balance_wallet
            </span>
          </span>
          <span className="font-headline text-title-md text-light-inverse-on-surface">ArthaLedger</span>
          <span className="font-label text-label-sm text-light-inverse-primary">Private Ledger</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-gutter-md">
        <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg shadow-sm">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-primary">
              Administrator Access
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface">Sign in to Ledger</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Access your Primary Operating Account, transactions, and official statements.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="login-email" className="font-label text-label-md text-light-on-surface">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-surface-warm px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="login-password" className="font-label text-label-md text-light-on-surface">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-surface-warm px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>

            {error && (
              <p className="font-body text-body-md text-debit" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="pt-gutter-sm border-t border-light-outline-variant font-label text-label-sm text-light-on-surface-variant flex items-center justify-between">
            <span>Demo Admin:</span>
            <span className="font-mono text-mono-md">pavan@arthaledger.in / admin123</span>
          </div>
        </div>
      </main>
    </div>
  );
}
