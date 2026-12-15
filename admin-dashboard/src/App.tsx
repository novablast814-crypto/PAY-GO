import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Loader2, ShieldAlert } from 'lucide-react';
import { supabase, type AdminProfile } from './lib/supabase.ts';
import { LoginPage } from './components/LoginPage.tsx';
import { DashboardApp } from './components/DashboardApp.tsx';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProfile = async (currentSession: Session | null) => {
      if (!currentSession) {
        if (active) {
          setProfile(null);
          setAccessDenied(false);
          setLoading(false);
        }
        return;
      }

      const { data, error } = await supabase
        .from('admin_profiles')
        .select('*')
        .eq('id', currentSession.user.id)
        .eq('is_active', true)
        .maybeSingle();

      if (!active) return;

      if (error || !data) {
        setProfile(null);
        setAccessDenied(true);
      } else {
        setProfile(data as AdminProfile);
        setAccessDenied(false);
      }
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      void loadProfile(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(true);
      void loadProfile(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  if (accessDenied || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
        <div className="max-w-md rounded-2xl border border-rose-500/30 bg-slate-900 p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-400" />
          <h2 className="text-lg font-bold text-white">Akses Ditolak</h2>
          <p className="mt-1 text-sm text-slate-400">
            Akun <strong>{session.user.email}</strong> tidak terdaftar sebagai admin aktif di tabel{' '}
            <code>admin_profiles</code>.
          </p>
          <button
            onClick={() => void supabase.auth.signOut()}
            className="mt-5 rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  return <DashboardApp profile={profile} />;
}
