import type { DbAccount, DbCategory, DbTransaction } from './types';

function escape(v: string | number | null | undefined): string {
  if (v == null) return '';
  const s = String(v);
  if (s.includes(';') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildTransactionsCsv(
  transactions: DbTransaction[],
  categories: DbCategory[],
  accounts: DbAccount[],
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));

  const header = [
    'Datum',
    'Titel',
    'Typ',
    'Betrag',
    'Kategorie',
    'Konto',
  ].join(';');

  const rows = transactions.map((t) =>
    [
      new Date(t.date).toISOString().slice(0, 10),
      escape(t.title),
      t.type === 'income' ? 'Einnahme' : 'Ausgabe',
      Number(t.amount).toFixed(2).replace('.', ','),
      escape(t.category_id ? catMap.get(t.category_id) ?? '' : ''),
      escape(t.account_id ? accMap.get(t.account_id) ?? '' : ''),
    ].join(';'),
  );

  return [header, ...rows].join('\n');
}

export function downloadCsv(filename: string, csv: string): void {
  // BOM for Excel UTF-8 recognition
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
