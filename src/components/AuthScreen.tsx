import { useState } from 'react';
import { LockKeyhole, LogIn } from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase';
import { GlassButton, GlassCard, GlassInput } from '@/components/ui/GlassComponents';

export function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setLoading(true);
    try {
      const { error } = await getSupabaseClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Login gagal. Periksa email dan kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-ambient flex min-h-screen items-center justify-center px-4 py-10">
      <GlassCard strong className="w-full max-w-md p-7 sm:p-9">
        <div className="mb-7 text-center">
          <img src="/logo-bilafiah.png" alt="Bilafiah Travel" className="mx-auto mb-4 h-16 w-40 object-contain" />
          <h1 className="text-2xl font-bold text-navy-deep">Masuk ke ID Studio</h1>
          <p className="mt-2 text-sm text-navy-slate">Gunakan akun admin HRD Bilafiah Travel.</p>
        </div>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <GlassInput
            type="email"
            label="Email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="admin@bilafiah.com"
            required
          />
          <GlassInput
            type="password"
            label="Kata sandi"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {errorMessage && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
          <GlassButton type="submit" className="w-full" loading={loading} disabled={!email || !password}>
            <LogIn className="h-4 w-4" /> Masuk
          </GlassButton>
        </form>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-navy-slate">
          <LockKeyhole className="h-3.5 w-3.5" /> Akun dibuat melalui Supabase Dashboard.
        </p>
      </GlassCard>
    </main>
  );
}
