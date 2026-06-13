/**
 * AI-powered personal greeting.
 * Calls Claude Haiku for a varied warm message, cached per time-of-day.
 * Falls back to static greeting if no API key is configured.
 */

type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

interface CacheEntry {
  text: string;
  timestamp: number;
  timeOfDay: TimeOfDay;
  name: string;
}

const CACHE_KEY = 'ledger.greeting.v1';
// Refresh on each app load (within 4h) for variety while keeping it consistent
// within a single visit.
const CACHE_TTL_MS = 4 * 60 * 60 * 1000;

function timeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h < 5) return 'night';
  if (h < 11) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export function fallbackGreeting(name: string): string {
  const cap = capitalize(name);
  const tod = timeOfDay();
  if (tod === 'morning') return `Guten Morgen, ${cap}`;
  if (tod === 'afternoon') return `Guten Tag, ${cap}`;
  if (tod === 'evening') return `Guten Abend, ${cap}`;
  return `Gute Nacht, ${cap}`;
}

function readCachedFor(name: string): string | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as CacheEntry;
    if (
      c.name === name &&
      c.timeOfDay === timeOfDay() &&
      Date.now() - c.timestamp < CACHE_TTL_MS
    ) {
      return c.text;
    }
    return null;
  } catch {
    return null;
  }
}

export function readGreetingCache(name: string): string | null {
  return readCachedFor(name);
}

/**
 * Returns a fresh greeting from AI or falls back to static.
 * Always returns something even on failure.
 */
export async function generateGreeting(name: string): Promise<string> {
  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;
  if (!apiKey) return fallbackGreeting(name);

  const cached = readCachedFor(name);
  if (cached) return cached;

  const tod = timeOfDay();
  const todLabel =
    tod === 'morning' ? 'Vormittag' : tod === 'afternoon' ? 'Nachmittag' : tod === 'evening' ? 'Abend' : 'Nacht';

  const prompt = `Erstelle eine kurze, persönliche, warme Begrüßung auf Deutsch (de-AT, Du-Form) für eine Finanz-App.
Der Name des Nutzers ist "${capitalize(name)}". Aktuelle Tageszeit: ${todLabel}.

Regeln:
- Maximal 50 Zeichen
- Freundlich, aber nicht kitschig
- VARIIERE — fang NICHT immer mit "Hallo" oder "Hey" an
- Mal eine Frage, mal ein Statement, mal motivierend, mal entspannt
- Verwende den Namen einmal natürlich
- Beziehe dich locker auf die Tageszeit ohne sie wörtlich zu nennen
- Beispiele für gute Vibes (nicht kopieren, nur als Inspiration):
  · "Servus ${capitalize(name)}, was steht heute an?"
  · "Schön dich zu sehen, ${capitalize(name)}."
  · "Bereit für den Tag, ${capitalize(name)}?"
  · "Mahlzeit ${capitalize(name)}!"
  · "Na ${capitalize(name)}, wie läuft's?"
  · "${capitalize(name)}, alles im Griff?"

Gib NUR die Begrüßung zurück. Keine Anführungszeichen. Kein anderer Text. Keine Emojis.`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 80,
        // Higher temperature for variety
        temperature: 1.0,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!r.ok) return fallbackGreeting(name);
    const data = (await r.json()) as { content?: Array<{ type: string; text: string }> };
    const text = data.content?.find((c) => c.type === 'text')?.text?.trim();
    if (!text) return fallbackGreeting(name);

    // Strip stray quotes / trailing punctuation noise
    const cleaned = text
      .replace(/^["'„«»]+|["'„«»]+$/g, '')
      .replace(/\n.+/s, '')
      .slice(0, 60)
      .trim();
    if (!cleaned) return fallbackGreeting(name);

    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          text: cleaned,
          timestamp: Date.now(),
          timeOfDay: tod,
          name,
        } satisfies CacheEntry),
      );
    } catch {
      /* ignore quota */
    }
    return cleaned;
  } catch {
    return fallbackGreeting(name);
  }
}
