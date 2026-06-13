import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/Button';

type Mode = 'signin' | 'signup';

export function Login() {
  const { user, signIn, signUp, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && user) navigate('/', { replace: true });
  }, [user, authLoading, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    const fn = mode === 'signin' ? signIn : signUp;
    const { error } = await fn(email.trim(), password);
    setSubmitting(false);
    if (error) {
      setError(error.message);
      return;
    }
    if (mode === 'signup') {
      setInfo('Check deine E-Mails, um den Account zu bestätigen.');
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient blobs */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute -top-32 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-accent/25 blur-[140px]" />
        <div className="absolute bottom-[-200px] right-[-120px] h-[420px] w-[520px] rounded-full bg-cyan-glow/15 blur-[140px]" />
      </div>

      <div className="relative z-10 flex min-h-screen items-center justify-center px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="glass w-full max-w-md p-8 sm:p-10 shadow-card"
        >
          <Logo />

          <div className="mt-7">
            <h1 className="text-2xl font-semibold tracking-tight text-gradient">
              {mode === 'signin' ? 'Willkommen zurück' : 'Account erstellen'}
            </h1>
            <p className="mt-1.5 text-sm text-white/55">
              {mode === 'signin'
                ? 'Melde dich an, um deine Finanzen zu sehen.'
                : 'Starte in unter 30 Sekunden mit Ledger.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-3.5">
            <Field
              icon={<Mail className="h-4 w-4 text-white/40" />}
              type="email"
              placeholder="E-Mail"
              value={email}
              onChange={setEmail}
              autoComplete="email"
            />
            <Field
              icon={<Lock className="h-4 w-4 text-white/40" />}
              type="password"
              placeholder="Passwort"
              value={password}
              onChange={setPassword}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />

            {error ? (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
              >
                {error}
              </motion.p>
            ) : null}
            {info ? (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
              >
                {info}
              </motion.p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              fullWidth
              disabled={submitting || !email || !password}
              icon={
                submitting ? null : <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
              }
            >
              {submitting
                ? 'Bitte warten…'
                : mode === 'signin'
                ? 'Anmelden'
                : 'Registrieren'}
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-white/45">
            <span>
              {mode === 'signin' ? 'Noch kein Account?' : 'Schon registriert?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError(null);
                setInfo(null);
              }}
              className="text-accent hover:text-accent-soft transition-colors"
            >
              {mode === 'signin' ? 'Jetzt registrieren' : 'Anmelden'}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-gradient shadow-glow-soft">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none">
          <path
            d="M6 4v16h12"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17" cy="9" r="2" fill="currentColor" />
        </svg>
      </div>
      <div className="flex flex-col leading-tight">
        <span className="text-base font-semibold tracking-tight text-white">Ledger</span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-white/40">Finance</span>
      </div>
    </div>
  );
}

function Field({
  icon,
  type,
  placeholder,
  value,
  onChange,
  autoComplete,
}: {
  icon: React.ReactNode;
  type: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  return (
    <label className="flex h-12 items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 transition-colors focus-within:border-accent/50 focus-within:bg-white/[0.04]">
      {icon}
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className="h-full flex-1 bg-transparent text-sm text-white placeholder:text-white/30 outline-none"
        required
      />
    </label>
  );
}
