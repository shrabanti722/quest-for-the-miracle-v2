/**
 * Local checkpoint save (localStorage key `quest-for-the-miracle-v2:save`).
 *
 *   save.checkpoint(world)   at every world entrance (WorldScene does this)
 *   save.discover(id)        when a discovery starts (core/Discovery does this)
 *   save.has(id)             is a discovery done?
 *   save.clearChapter(world) Restart chapter: forget that chapter's discoveries
 *   save.reset()             Begin anew
 *
 * Discovery ids are prefixed with their world: `<world>-<name>` (e.g. `forest-chime`),
 * which is how clearChapter() knows what belongs to a chapter.
 *
 * Storage failures never throw: they set `save.failed` and the session continues
 * in memory. Dev params: `?fresh=1` ignores the stored save (and starts over),
 * `?solved=a,b` pretends those discoveries are done.
 *
 * v2.1 migration: the Village chapter was removed. A stored chapter 'village' (or any
 * unknown chapter) continues at the first chapter (the forest); 'village-*' discoveries
 * are dropped.
 */
import { isWorldKey, JOURNEY } from '../data/chapters';
import type { WorldKey } from './GameState';

export interface SaveData {
  v: 2;
  /** The chapter to continue from (last world entrance reached). */
  chapter: WorldKey;
  /** Completed (or started: a reveal that has begun counts as done) discovery ids. */
  discoveries: string[];
  /** The finale reveal has played once (the clearing never replays it). */
  finaleSeen: boolean;
  /** After the ending (Stay in the clearing / back from meditation): the clearing opens warm and free. */
  after: boolean;
}

const KEY = 'quest-for-the-miracle-v2:save';

const blank = (): SaveData => ({ v: 2, chapter: JOURNEY[0], discoveries: [], finaleSeen: false, after: false });

/** Discovery ids of removed chapters (v2.1: the Village). */
const REMOVED = (id: string): boolean => id.startsWith('village-');

class SaveStore {
  data: SaveData = blank();
  /** a save existed when the page loaded (the start screen offers Continue) */
  existed = false;
  /** the last write failed (private mode, quota, disabled storage) */
  failed = false;
  /** discoveries injected by ?solved= (never written) */
  private pretend = new Set<string>();

  constructor() {
    const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
    const fresh = params.get('fresh') === '1';
    if (!fresh) this.load();
    for (const id of (params.get('solved') ?? '').split(',').map((s) => s.trim()).filter(Boolean)) this.pretend.add(id);
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const j = JSON.parse(raw) as Partial<SaveData>;
      if (j.v !== 2) return;
      this.data = {
        v: 2,
        // 'village' (removed in v2.1) and anything unknown → the first chapter (the forest)
        chapter: isWorldKey(j.chapter) ? j.chapter : JOURNEY[0],
        discoveries: Array.isArray(j.discoveries) ? j.discoveries.filter((d) => typeof d === 'string' && !REMOVED(d)) : [],
        finaleSeen: !!j.finaleSeen,
        after: !!j.after,
      };
      this.existed = true;
    } catch {
      /* unreadable: start fresh */
    }
  }

  private write(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }

  checkpoint(world: WorldKey): void {
    this.data.chapter = world;
    if (world !== 'clearing') this.data.after = false;
    this.write();
  }

  discover(id: string): void {
    if (!this.data.discoveries.includes(id)) this.data.discoveries.push(id);
    this.write();
  }

  has(id: string): boolean {
    return this.pretend.has(id) || this.data.discoveries.includes(id);
  }

  setFinaleSeen(): void {
    this.data.finaleSeen = true;
    this.write();
  }

  /** The ending has been reached and the player stays (or returns from meditation). */
  setAfter(v = true): void {
    this.data.chapter = 'clearing';
    this.data.after = v;
    this.data.finaleSeen = this.data.finaleSeen || v;
    this.write();
  }

  /** Restart chapter: forget the discoveries that belong to `world` (and ?solved= ones for it). */
  clearChapter(world: WorldKey): void {
    const own = (id: string) => id.startsWith(`${world}-`);
    this.data.discoveries = this.data.discoveries.filter((d) => !own(d));
    for (const id of [...this.pretend]) if (own(id)) this.pretend.delete(id);
    if (world === 'clearing') {
      this.data.finaleSeen = false;
      this.data.after = false;
    }
    this.data.chapter = world;
    this.write();
  }

  reset(): void {
    this.data = blank();
    this.pretend.clear();
    this.existed = false;
    this.write();
  }
}

export const save = new SaveStore();
