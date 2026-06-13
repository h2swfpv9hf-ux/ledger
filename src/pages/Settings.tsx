import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Download, LogOut, Lock, Info, Database } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { SectionTitle } from '../components/SectionTitle';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { SyncStatusBadge } from '../components/SyncStatusBadge';
import { useAuth } from '../context/AuthContext';
import { useAccounts, useCategories, useTransactions } from '../context/DataContext';
import { buildTransactionsCsv, downloadCsv } from '../lib/dataExport';
import { supabase } from '../lib/supabase';

const APP_VERSION = '0.5.0';

export function Settings() {
  const { user, signOut } = useAuth();
  const { transactions } = useTransactions();
  const { categories } = useCategories();
  const { accounts } = useAccounts();

  const [pwOpen, setPwOpen] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const email = user?.email ?? '';
  const localPart = email.split('@')[0] || 'Du';
  const initials = (localPart.match(/[a-zA-ZäöüÄÖÜ]/g) ?? [localPart[0] ?? 'L'])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleExport = () => {
    const csv = buildTransactionsCsv(transactions, categories, accounts);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`ledger-export-${stamp}.csv`, csv);
    setExportFeedback(`${transactions.length} Transaktionen exportiert.`);
    setTimeout(() => setExportFeedback(null), 4000);
  };

  return (
    <PageTransition>
      <PageHeader eyebrow="Konto" title="Einstellungen" subtitle="Persönlich und privat." />

      {/* Profile */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Card>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-gradient text-sm font-semibold text-white shadow-glow-soft">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-white">{capitalize(localPart)}</p>
              <p className="truncate text-sm text-white/50">{email}</p>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Sync status */}
      <section className="flex flex-col gap-3">
        <SectionTitle title="Sync Status" />
        <Card padded={false}>
          <div className="p-3">
            <SyncStatusBadge />
          </div>
          <div className="border-t border-white/[0.04] grid grid-cols-3 divide-x divide-white/[0.04]">
            <Stat label="Transaktionen" value={transactions.length} />
            <Stat label="Kategorien" value={categories.length} />
            <Stat label="Konten" value={accounts.length} />
          </div>
        </Card>
      </section>

      {/* Data export */}
      <section className="flex flex-col gap-3">
        <SectionTitle title="Daten" />
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 ring-1 ring-inset ring-accent/20">
                <Database className="h-[18px] w-[18px] text-accent" strokeWidth={2} />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Daten exportieren</p>
                <p className="text-xs text-white/55">
                  Alle Transaktionen als CSV (Excel-kompatibel, UTF-8 BOM).
                </p>
                {exportFeedback ? (
                  <p className="mt-1 text-xs text-success">{exportFeedback}</p>
                ) : null}
              </div>
            </div>
            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" />}
              onClick={handleExport}
              disabled={transactions.length === 0}
            >
              CSV laden
            </Button>
          </div>
        </Card>
      </section>

      {/* Security */}
      <section className="flex flex-col gap-3">
        <SectionTitle title="Sicherheit" />
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.04] ring-1 ring-inset ring-white/[0.06]">
                <Lock className="h-[18px] w-[18px] text-white/70" strokeWidth={2} />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Passwort ändern</p>
                <p className="text-xs text-white/55">
                  Mindestens 6 Zeichen. Wird sofort in Supabase aktualisiert.
                </p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => setPwOpen(true)}>
              Ändern
            </Button>
          </div>
        </Card>
      </section>

      {/* About */}
      <section className="flex flex-col gap-3">
        <SectionTitle title="App" />
        <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.04] ring-1 ring-inset ring-white/[0.06]">
              <Info className="h-[18px] w-[18px] text-white/70" strokeWidth={2} />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Ledger</p>
              <p className="text-xs text-white/55">
                Version {APP_VERSION} · Privater Gebrauch · Dark Mode
              </p>
            </div>
          </div>
        </Card>
      </section>

      <Button
        variant="danger"
        icon={<LogOut className="h-4 w-4" />}
        fullWidth
        onClick={() => signOut()}
      >
        Abmelden
      </Button>

      <p className="text-center text-xs text-white/30">Ledger · {APP_VERSION}</p>

      <PasswordChangeModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </PageTransition>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">{label}</p>
      <p className="mt-1 text-base font-semibold tabular text-white">{value}</p>
    </div>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function PasswordChangeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (pw.length < 6) {
      setError('Passwort muss mindestens 6 Zeichen haben.');
      return;
    }
    if (pw !== pw2) {
      setError('Passwörter stimmen nicht überein.');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setSubmitting(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSuccess(true);
    setPw('');
    setPw2('');
    setTimeout(onClose, 1200);
  };

  return (
    <Modal open={open} onClose={onClose} title="Passwort ändern">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">
            Neues Passwort
          </span>
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            required
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">
            Wiederholen
          </span>
          <input
            type="password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            required
          />
        </label>
        {error ? (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
            Passwort aktualisiert.
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" type="button" onClick={onClose}>
            Abbrechen
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Speichern…' : 'Aktualisieren'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
