/**
 * Discovery: one reveal in a world (GDD §2 "The discovery loop", "Stillness and
 * sitting", "Hints and accessible progress"). Generic: the scene supplies the
 * picture and sound; this class supplies the rules.
 *
 *   Start:    `stillSeconds` (3 s) of stillness inside `zone`, or the `verb` (E / Space /
 *             the touch button / the accessible route), or `assist()` (Show the way,
 *             or Help in the pause menu).
 *             While the older traveller is speaking nearby the stillness waits for him to finish
 *             (it counts from the end of his line), so stopping to listen never starts a reveal.
 *   Progress: `progress` (0..1) is the stillness build-up in the zone; the Revelation turns it
 *             into the shared anticipation (the world quiets progressively), onProgress adds
 *             the scene's own early response.
 *   onStart:  the scene must give a visible response within about one second. It may
 *             return a Promise; when it resolves the discovery is complete (onComplete).
 *             v2.2: a world's main reveal returns `this.revelation.run({...})` (core/Revelation.ts).
 *             The save is written when the reveal STARTS: once begun, it always completes
 *             and stays, even across a reload.
 *   restore:  if the save already has `id`, `restore()` is called right after the scene's
 *             setup() and must put the world in its completed state instantly (no replay).
 *   Hints:    after `hintAfter` s (15) near the zone while unresolved → overlay.hint(hint);
 *             `showWayAfter` s (20) later, or after any `noteLoop()`, the "Show the way"
 *             pill appears. Assistance opens the same reveal, with the same reward.
 *   Gate:     `ready()` can hold back the stillness / verb triggers (e.g. "only after the
 *             bell was heard"); hints and assist ignore it, so nobody is ever stuck.
 *
 * Ids are `<world>-<name>` (Save.clearChapter relies on the prefix).
 *
 * Usage (inside a WorldScene.setup()):
 *
 *   this.chimeFound = new Discovery(this, {
 *     id: 'forest-chime',
 *     zone: { x0: 3100, x1: 3450 },          // or { x, y, r }
 *     verb: LINES.verbs.listen,
 *     verbAt: { x: 3330, y: 566 },           // where the prompt sits (default: zone centre)
 *     name: FOREST_TEXT.chimeName,           // accessible route: "Move to the chime"
 *     hint: FOREST_TEXT.hint,
 *     onProgress: (t) => this.quietBirds(t), // optional early response while standing still
 *     onStart: async (how) => { this.ringChime(); await this.wait(4000); },
 *     onComplete: () => (this.exitOpen = true),
 *     restore: () => this.showSolved(),
 *   });
 *   if (this.chimeFound.done) ...            // already solved (restore() will also run)
 */
import { LINES } from '../data/lines';
import { save } from './Save';
import { services } from './services';
import { track } from '../services/analytics';
import type { WorldScene } from './WorldScene';
import type { Zone } from './Interactables';

export type DiscoveryZone = { x0: number; x1: number } | { x: number; y: number; r: number };
export type StartHow = 'still' | 'verb' | 'assist';
export type DiscoveryState = 'idle' | 'running' | 'done';

export interface DiscoveryOpts {
  /** `<world>-<name>`, unique, persisted */
  id: string;
  /** where stillness counts (and where the hint timer runs) */
  zone: DiscoveryZone;
  /** capitalised verb shown in the prompt / touch button / accessible route (LINES.verbs.*) */
  verb?: string;
  /** where the verb prompt sits and the verb reaches from (default: zone centre on the band) */
  verbAt?: { x: number; y: number; r?: number };
  /** e.g. "the chime": used for the accessible "Move to the chime" action */
  name?: string;
  /** seconds of stillness in the zone that start it (default 3; 0 disables the stillness trigger) */
  stillSeconds?: number;
  hint?: string;
  hintAfter?: number;
  showWayAfter?: number;
  /** how far around the zone counts as "near" for the hint timer (default 260 px) */
  nearPad?: number;
  /** where Show the way walks the traveller before starting (default: verbAt / zone centre) */
  assistAt?: { x: number; y?: number };
  /** gate for the stillness / verb triggers (hints and assist ignore it) */
  ready?: () => boolean;
  /** 0..1 while standing still in the zone before the start (optional early response) */
  onProgress?: (t: number) => void;
  onStart: (how: StartHow) => void | Promise<unknown>;
  onComplete?: () => void;
  restore: () => void;
}

export class Discovery {
  readonly id: string;
  state: DiscoveryState = 'idle';
  /** this discovery was started through Show the way / Help (for analytics only, never a penalty) */
  assisted = false;
  readonly opts: DiscoveryOpts;
  private scene: WorldScene;
  private nearTime = 0;
  private hintShown = false;
  private wayOffered = false;
  private loopNoted = false;
  private hintUpFor = 0;
  private verbZone: Zone | null = null;
  private progressT = 0;

  /** 0..1 stillness build-up in the zone before the start (0 once resolved) */
  get progress(): number {
    return this.state === 'idle' ? this.progressT : 0;
  }

  constructor(scene: WorldScene, opts: DiscoveryOpts) {
    this.scene = scene;
    this.opts = opts;
    this.id = opts.id;
    if (save.has(opts.id)) this.state = 'done';
    if (opts.verb) {
      const at = this.verbAt;
      this.verbZone = scene.interact.add({
        id: `discovery:${opts.id}`,
        x: at.x,
        y: at.y,
        r: at.r ?? 90,
        label: opts.verb,
        promptY: at.y - 74,
        enabled: false,
        onInteract: () => this.start('verb'),
      });
    }
    scene.addDiscovery(this);
  }

  get done(): boolean {
    return this.state === 'done';
  }

  get resolved(): boolean {
    return this.state !== 'idle';
  }

  get centre(): { x: number; y: number } {
    const z = this.opts.zone;
    if ('x0' in z) return { x: (z.x0 + z.x1) / 2, y: this.scene.bandMid((z.x0 + z.x1) / 2) };
    return { x: z.x, y: z.y };
  }

  get verbAt(): { x: number; y: number; r?: number } {
    return this.opts.verbAt ?? this.centre;
  }

  /** Is the traveller inside the stillness zone? */
  inZone(px: number, py: number): boolean {
    const z = this.opts.zone;
    if ('x0' in z) return px >= z.x0 && px <= z.x1;
    return Math.abs(px - z.x) + Math.abs(py - z.y) * 0.5 <= z.r;
  }

  private near(px: number, py: number): boolean {
    const pad = this.opts.nearPad ?? 260;
    const z = this.opts.zone;
    if ('x0' in z) return px >= z.x0 - pad && px <= z.x1 + pad;
    return Math.abs(px - z.x) + Math.abs(py - z.y) * 0.5 <= z.r + pad;
  }

  /** Distance from the traveller to the zone (0 inside). */
  distance(px: number): number {
    const z = this.opts.zone;
    if ('x0' in z) return px < z.x0 ? z.x0 - px : px > z.x1 ? px - z.x1 : 0;
    return Math.max(0, Math.abs(px - z.x) - z.r);
  }

  /** Called by WorldScene right after setup(): restore a completed discovery. */
  restoreIfDone(): void {
    if (this.state === 'done') this.opts.restore();
  }

  /** The player went around a loop (or otherwise showed they are searching): offer Show the way. */
  noteLoop(): void {
    if (this.state === 'idle') this.loopNoted = true;
  }

  /** Start the reveal (no-op once started). */
  start(how: StartHow): void {
    if (this.state !== 'idle') return;
    this.state = 'running';
    if (this.verbZone) this.verbZone.enabled = false;
    this.clearHelp();
    save.discover(this.id);
    track('discovery_found', { discovery: this.id, chapter: this.scene.world, assisted: this.assisted });
    let result: void | Promise<unknown> = undefined;
    try {
      result = this.opts.onStart(how);
    } catch (e) {
      console.error(e);
    }
    const finish = () => {
      if (this.state !== 'running' || !this.scene.sys.isActive()) return;
      this.state = 'done';
      this.opts.onComplete?.();
    };
    if (result && typeof (result as Promise<unknown>).then === 'function') (result as Promise<unknown>).then(finish, finish);
    else finish();
  }

  /** Show the way / Help: walk to the landmark and start the same reveal. */
  async assist(): Promise<void> {
    if (this.state !== 'idle') return;
    this.assisted = true;
    this.clearHelp();
    const at = this.opts.assistAt ?? this.verbAt;
    await this.scene.autoWalkTo(at.x, at.y);
    if (this.scene.sys.isActive()) this.start('assist');
  }

  private clearHelp(): void {
    if (this.hintShown) services.overlay.hint(null);
    this.hintShown = false;
    this.wayOffered = false;
    this.loopNoted = false;
    this.hintUpFor = 0;
  }

  /** Whether this discovery currently wants the Show the way pill. */
  get wantsWay(): boolean {
    return this.state === 'idle' && this.wayOffered;
  }

  /** Per-frame update from WorldScene (only while the scene runs). */
  update(dt: number): void {
    const sc = this.scene;
    const pl = sc.player;
    if (this.state !== 'idle') return;
    const ready = this.opts.ready?.() ?? true;
    if (this.verbZone) this.verbZone.enabled = ready;

    // stillness trigger
    const inZone = this.inZone(pl.x, pl.y);
    const need = this.opts.stillSeconds ?? 3;
    if (need > 0 && ready && inZone) {
      // (the older traveller speaks only when asked, so he never holds a stillness discovery back)
      const t = Math.min(1, sc.stillness.stillFor / need);
      if (t !== this.progressT) this.opts.onProgress?.(t);
      this.progressT = t;
      if (t >= 1) {
        this.start('still');
        return;
      }
    } else if (this.progressT !== 0) {
      this.progressT = 0;
      this.opts.onProgress?.(0);
    }

    // hints: only while near and unresolved; leaving resets the timer
    const near = this.near(pl.x, pl.y);
    if (!near) {
      if (this.hintShown) services.overlay.hint(null);
      this.hintShown = false;
      this.nearTime = 0;
      this.hintUpFor = 0;
      this.wayOffered = this.loopNoted;
      return;
    }
    this.nearTime += dt;
    if (this.opts.hint && this.nearTime >= (this.opts.hintAfter ?? 15) && !this.hintShown) {
      this.hintShown = true;
      services.overlay.hint(this.opts.hint);
    }
    if (this.hintShown || !this.opts.hint) this.hintUpFor += dt;
    const wayAt = (this.opts.hintAfter ?? 15) * (this.opts.hint ? 0 : 1) + (this.opts.showWayAfter ?? 20);
    if (this.loopNoted || this.hintUpFor >= wayAt) this.wayOffered = true;
  }

  /** Accessible-route actions for this discovery: "Move to <name>" and the verb. */
  a11yActions(): { label: string; run: () => Promise<unknown> | void; when: () => boolean }[] {
    const out: { label: string; run: () => Promise<unknown> | void; when: () => boolean }[] = [];
    if (this.opts.name) {
      const at = this.verbAt;
      out.push({ label: LINES.moveTo(this.opts.name), run: () => this.scene.autoWalkTo(at.x, at.y), when: () => this.state === 'idle' });
    }
    if (this.opts.verb) {
      out.push({
        label: this.opts.verb,
        run: async () => {
          const at = this.verbAt;
          if (Math.abs(this.scene.player.x - at.x) > (at.r ?? 90)) await this.scene.autoWalkTo(at.x, at.y);
          this.start('verb');
        },
        when: () => this.state === 'idle',
      });
    }
    return out;
  }
}
