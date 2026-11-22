import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useWasloStore } from '../../store/useWasloStore';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';

export const OwnerLoginView: React.FC = () => {
  const loginOwner = useWasloStore((s) => s.loginOwner);
  const hydrateFromCloud = useWasloStore((s) => s.hydrateFromCloud);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    let res = loginOwner(username, password);
    if (!res.success) {
      setChecking(true);
      await hydrateFromCloud();
      setChecking(false);
      res = loginOwner(username, password);
    }
    if (!res.success) {
      setError(res.error || 'Invalid credentials.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#EFEFE9] px-4 text-[#0F172A] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]">
      <Card className="w-full max-w-sm rounded-3xl border-0 p-6 shadow-sm dark:border">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#09090B] font-display text-xl font-extrabold text-[#B8FF00]">
          W
        </div>
        <h1 className="mt-4 text-center font-display text-2xl font-extrabold tracking-tight">
          Owner Sign In
        </h1>
        <p className="mt-1 text-center text-[14px] text-[#64748B] dark:text-[#94A3B8]">
          Enter the username and password provided by Waslo Admin
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <div>
            <label className="mb-1 block text-[14px] font-semibold">Username</label>
            <Input
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError('');
              }}
              placeholder="e.g. malabar.owner"
              autoComplete="username"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-[14px] font-semibold">Password</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p className="text-center text-[13px] font-semibold text-rose-600">
              {error}
            </p>
          )}

          <Button type="submit" variant="lime" className="w-full" disabled={checking}>
            <Lock className="h-4 w-4" />
            {checking ? 'Checking...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-5 text-center text-[12px] text-[#64748B] dark:text-[#94A3B8]">
          Need an account? Contact your Waslo administrator.
        </p>
      </Card>
    </div>
  );
};
