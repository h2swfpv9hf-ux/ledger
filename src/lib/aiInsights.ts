import type { DbBudget, DbCategory, DbTransaction } from './types';

export type InsightCategory =
  | 'pattern'    // spending pattern / behavior
  | 'tip'        // actionable advice
  | 'win'        // positive recognition
  | 'warning'    // risk / overspend
  | 'observation'; // neutral fact

export interface AiInsight {
  id: string;
  category: InsightCategory;
  title: string;       // short observation (60 chars)
  detail: string;      // specific data / context (120 chars)
  tip: string;         // concrete actionable tip (90 chars)
  /** Optional headline value to highlight in the card. */
  metric?: string;
  /** Optional comparison context, e.g. "+15 % vs Vormonat". */
  comparison?: string;
}

interface CacheEntry {
  signature: string;
  insights: AiInsight[];
  timestamp: number;
}

const CACHE_KEY = 'ledger.ai-insights.v3';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function readCache(): CacheEntry | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(entry: CacheEntry): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* ignore quota */
  }
}

function signatureFor(transactions: DbTransaction[], budgets: DbBudget[]): string {
  const lastId = transactions[0]?.id ?? '';
  const count = transactions.length;
  const budgetCount = budgets.length;
  return `v3.${count}.${lastId}.${budgetCount}`;
}

/**
 * Detailed summary — gives the model concrete data points to anchor advice in.
 */
function compactSummary(
  transactions: DbTransaction[],
  categories: DbCategory[],
  budgets: DbBudget[],
): string {
  const now = new Date();
  const startCur = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const start90 = now.getTime() - 90 * 86_400_000;

  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const fmt = (n: number) => `${n.toFixed(2)}€`;
  const days = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  const recentTx = transactions.filter((t) => new Date(t.date).getTime() >= start90);

  // Aggregate
  const cur = { income: 0, expense: 0 };
  const prev = { income: 0, expense: 0 };
  const byCatCur = new Map<string, number>();
  const byCatPrev = new Map<string, number>();
  const weekdaySpend = [0, 0, 0, 0, 0, 0, 0];
  const dayCount = [0, 0, 0, 0, 0, 0, 0];
  const expensesCur: { title: string; amount: number; category: string }[] = [];

  for (const t of recentTx) {
    const ts = new Date(t.date).getTime();
    const amount = Number(t.amount);
    const name = t.category_id ? catName.get(t.category_id) ?? 'Sonstige' : 'Sonstige';
    if (ts >= startCur) {
      if (t.type === 'income') cur.income += amount;
      else {
        cur.expense += amount;
        byCatCur.set(name, (byCatCur.get(name) ?? 0) + amount);
        const dow = new Date(t.date).getDay();
        weekdaySpend[dow] += amount;
        dayCount[dow] += 1;
        expensesCur.push({ title: t.title, amount, category: name });
      }
    } else if (ts >= startPrev) {
      if (t.type === 'income') prev.income += amount;
      else {
        prev.expense += amount;
        byCatPrev.set(name, (byCatPrev.get(name) ?? 0) + amount);
      }
    }
  }

  // Top 5 individual expenses
  const top5Expenses = [...expensesCur]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  // Sparquote
  const savingsRate = cur.income > 0 ? ((cur.income - cur.expense) / cur.income) * 100 : null;
  const savingsRatePrev = prev.income > 0 ? ((prev.income - prev.expense) / prev.income) * 100 : null;

  const lines: string[] = [];
  lines.push(`### Aktueller Monat (${now.toLocaleDateString('de-AT')})`);
  lines.push(`Einnahmen: ${fmt(cur.income)}, Ausgaben: ${fmt(cur.expense)}, Netto: ${fmt(cur.income - cur.expense)}`);
  if (savingsRate != null) lines.push(`Sparquote: ${savingsRate.toFixed(1)}%`);

  lines.push(``);
  lines.push(`### Vormonat`);
  lines.push(`Einnahmen: ${fmt(prev.income)}, Ausgaben: ${fmt(prev.expense)}`);
  if (savingsRatePrev != null) lines.push(`Sparquote: ${savingsRatePrev.toFixed(1)}%`);

  lines.push(``);
  lines.push(`### Kategorien aktueller Monat (sortiert)`);
  const catEntries = [...byCatCur.entries()].sort((a, b) => b[1] - a[1]);
  catEntries.slice(0, 8).forEach(([n, v]) => {
    const prevV = byCatPrev.get(n);
    const delta = prevV != null ? ` (Vormonat ${fmt(prevV)})` : '';
    lines.push(`- ${n}: ${fmt(v)}${delta}`);
  });

  lines.push(``);
  lines.push(`### Wochentag-Ausgaben (Ø pro Wochentag aktueller Monat)`);
  weekdaySpend.forEach((v, i) => {
    const avg = dayCount[i] > 0 ? v / dayCount[i] : 0;
    lines.push(`- ${days[i]}: Ø ${fmt(avg)} (${dayCount[i]} Tage mit Ausgaben)`);
  });

  if (top5Expenses.length > 0) {
    lines.push(``);
    lines.push(`### Top 5 Einzelausgaben aktueller Monat`);
    top5Expenses.forEach((e) => {
      lines.push(`- ${e.title} (${e.category}): ${fmt(e.amount)}`);
    });
  }

  if (budgets.length > 0) {
    lines.push(``);
    lines.push(`### Aktive Budgets`);
    budgets.forEach((b) => {
      const cat = b.category_id ? catName.get(b.category_id) : null;
      lines.push(`- ${cat ?? 'Gesamt'}: Limit ${fmt(Number(b.monthly_limit))}`);
    });
  }

  return lines.join('\n');
}

export async function generateAiInsights(
  transactions: DbTransaction[],
  categories: DbCategory[],
  budgets: DbBudget[],
  options?: { force?: boolean },
): Promise<AiInsight[]> {
  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;
  if (!apiKey) return [];

  const sig = signatureFor(transactions, budgets);
  if (!options?.force) {
    const cached = readCache();
    if (cached && cached.signature === sig) return cached.insights;
  }

  if (transactions.length === 0) return [];

  const summary = compactSummary(transactions, categories, budgets);

  const prompt = `Du bist ein persönlicher Finanzcoach und analysierst die Finanzdaten deines Nutzers.
Sprich Du-Form, deutsch (de-AT). Sei spezifisch, nutze die ECHTEN Zahlen aus den Daten.
KEINE allgemeinen Phrasen wie "achte auf dein Budget" — immer konkret, mit Zahlen, mit klarem Tipp.

Gib 5–7 Insights aus folgenden Kategorien (gemischt):
- "pattern"      → erkanntes Verhaltensmuster (z. B. "Mittwochs gibst du Ø 80€ aus")
- "tip"          → konkreter Sparvorschlag mit Zahl
- "win"          → positives Verhalten loben (z. B. "47% gespart, super!")
- "warning"      → Risiko / Anomalie
- "observation"  → Neutrale Beobachtung

Output: NUR ein JSON-Array, ohne Erklärung davor/danach. Schema je Eintrag:
{
  "category": "pattern" | "tip" | "win" | "warning" | "observation",
  "title": "kurzer Headline (max 60 Zeichen)",
  "detail": "Erklärung mit ECHTEN Zahlen aus den Daten (max 120 Zeichen)",
  "tip": "umsetzbarer Tipp mit Zahl (max 90 Zeichen)",
  "metric": "Hervorhebungs-Zahl wie '€247' oder '47%' (optional, max 12 Zeichen)",
  "comparison": "Vergleichs-Kontext wie '+15% vs Vormonat' (optional, max 22 Zeichen)"
}

Daten:
${summary}`;

  let response: Response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
  } catch (e) {
    throw new Error('Netzwerkfehler beim AI-Aufruf: ' + (e as Error).message);
  }

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`AI-API Fehler ${response.status}: ${body.slice(0, 160)}`);
  }

  const json = (await response.json()) as {
    content: Array<{ type: string; text: string }>;
  };
  const text = json.content?.find((c) => c.type === 'text')?.text ?? '';
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return [];
  let parsed: Array<{
    category: string;
    title: string;
    detail: string;
    tip: string;
    metric?: string;
    comparison?: string;
  }> = [];
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return [];
  }

  const ALLOWED: InsightCategory[] = ['pattern', 'tip', 'win', 'warning', 'observation'];

  const insights: AiInsight[] = parsed
    .filter((p) => p.title && p.detail)
    .slice(0, 7)
    .map((p, i) => ({
      id: `ai-${i}`,
      category: (ALLOWED.includes(p.category as InsightCategory)
        ? p.category
        : 'observation') as InsightCategory,
      title: p.title.trim(),
      detail: p.detail.trim(),
      tip: (p.tip ?? '').trim(),
      metric: p.metric?.trim() || undefined,
      comparison: p.comparison?.trim() || undefined,
    }));

  writeCache({ signature: sig, insights, timestamp: Date.now() });
  return insights;
}

export function hasAiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_ANTHROPIC_API_KEY);
}
