/** Persisted player settings (volumes, reduced motion, captions). */
export interface SettingsData {
  music: number;
  ambience: number;
  sfx: number;
  reducedMotion: boolean;
  captions: boolean;
}

const KEY = 'quest-for-the-miracle:settings';

type Listener = (s: SettingsData) => void;

class SettingsStore {
  data: SettingsData;
  private listeners = new Set<Listener>();

  constructor() {
    const systemReduced = typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    this.data = { music: 0.8, ambience: 0.8, sfx: 0.8, reducedMotion: systemReduced, captions: true };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = { ...this.data, ...(JSON.parse(raw) as Partial<SettingsData>) };
    } catch {
      /* storage unavailable: defaults are fine */
    }
  }

  set<K extends keyof SettingsData>(key: K, value: SettingsData[K]): void {
    this.data[key] = value;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* ignore */
    }
    this.listeners.forEach((l) => l(this.data));
  }

  onChange(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

export const settings = new SettingsStore();
