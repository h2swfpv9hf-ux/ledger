import { useEffect, useState } from 'react';
import { fallbackGreeting, generateGreeting, readGreetingCache } from '../lib/greeting';

/**
 * Returns a personalized greeting. Synchronously returns either
 * a cached AI greeting or the static fallback, then upgrades to
 * a fresh AI greeting in the background.
 */
export function useAiGreeting(name: string): string {
  const [greeting, setGreeting] = useState<string>(() => {
    return readGreetingCache(name) ?? fallbackGreeting(name);
  });

  useEffect(() => {
    let cancelled = false;
    void generateGreeting(name).then((g) => {
      if (!cancelled) setGreeting(g);
    });
    return () => {
      cancelled = true;
    };
  }, [name]);

  return greeting;
}
