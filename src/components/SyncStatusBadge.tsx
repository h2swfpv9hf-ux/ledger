import { useEffect, useState } from 'react';
import { Cloud, CloudOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Status = 'connected' | 'syncing' | 'offline' | 'error';

interface Props {
  inline?: boolean;
}

export function SyncStatusBadge({ inline = false }: Props) {
  const [status, setStatus] = useState<Status>('syncing');

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      try {
        // Use a tiny no-cost call to verify connectivity.
        const { error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (!navigator.onLine) {
          setStatus('offline');
          return;
        }
        if (error) {
          setStatus('error');
        } else {
          setStatus('connected');
        }
      } catch {
        if (!cancelled) setStatus('error');
      }
    };

    void check();
    const handleOnline = () => void check();
    const handleOffline = () => setStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = window.setInterval(check, 30_000);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, []);

  const meta = {
    connected: {
      label: 'Synchronisiert',
      sub: 'Alle Daten in Supabase',
      icon: CheckCircle2,
      color: 'text-success',
      bg: 'bg-success/10',
    },
    syncing: {
      label: 'Synchronisiere…',
      sub: 'Verbindung wird geprüft',
      icon: RefreshCw,
      color: 'text-accent',
      bg: 'bg-accent/10',
    },
    offline: {
      label: 'Offline',
      sub: 'Keine Internetverbindung',
      icon: CloudOff,
      color: 'text-warning',
      bg: 'bg-warning/10',
    },
    error: {
      label: 'Verbindungsfehler',
      sub: 'Supabase nicht erreichbar',
      icon: CloudOff,
      color: 'text-danger',
      bg: 'bg-danger/10',
    },
  }[status];

  const Icon = meta.icon;

  if (inline) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full ${meta.bg} px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] ${meta.color}`}
      >
        <Icon className={`h-3 w-3 ${status === 'syncing' ? 'animate-spin' : ''}`} />
        {meta.label}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-xl px-2 py-3">
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-xl ${meta.bg} ring-1 ring-inset ring-white/[0.04]`}
      >
        <Icon
          className={`h-[18px] w-[18px] ${meta.color} ${status === 'syncing' ? 'animate-spin' : ''}`}
          strokeWidth={2}
        />
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium text-white">{meta.label}</p>
        <p className="text-xs text-white/45">{meta.sub}</p>
      </div>
      <Cloud className="h-4 w-4 text-white/30" />
    </div>
  );
}
