# v2.2 changes (product owner, 3 October 2026)

These override the GDD, the v2 plan and v2.1 wherever they conflict. v2.1's look rules (cosmic-day sky, no civilization, short walks) still apply.

## The owner's points
1. **The tune comes too many times, and it is too high-pitched.** Make it soft, maybe a different instrument.
2. **Players don't know what they are doing.** In v1 the older traveller appeared in scenes and said a few things. Bring him back for every scene.
3. **Realization text must not appear suddenly** (the valley's line did). It fades in with an animation.
4. **Mountain → cliff → clearing flow:**
   - The climb is difficult like v1: wind comes from time to time and pushes the traveller back. **Exactly two gusts.**
   - At the top it is clear the traveller can't go further (the path ends at the edge). The traveller sits there. After a while the light grows prominent, the fog clears, and the text comes: "…Were you ever far from it?" Then the glow starts moving, and it is clear the player should follow it. Following it changes the scene.
   - Next scene (Silent Sky): v1 had a cliff. The player arrives at the cliff (directly, or very close). The traveller looks up; past where the cliff ends, a little way into the sky, the constellation appears, then the text: **"You have looked everywhere. Now it's time to look within."** Then the scene slowly fades and the final scene appears.
   - Final scene (Clearing): the player arrives directly under the tree, understands they should sit, and the enlightenment happens.
5. **Every realization must be hard-hitting.** v1 cracked this; v2 doesn't. In v1 there was a moment of stillness, the reveal happened slowly with a moment of "wow", and then the text appeared with an animation. That was peaceful, and it gave the player time to take the words in and connect them, which made it hit.

## A. The Revelation pattern (shared, every world's main moment uses it)

Diagnosis: v2's reveals fire fast, the text arrives at once, and captions ("the fog lifts", "the familiar tune"), prompts and hints crowd the moment. v1 let the world go quiet, unfolded slowly while the player was still, held the image, and only then let the words arrive alone.

`Revelation` runs five phases:

| Phase | Duration | What happens |
|---|---|---|
| 1. Hush | 1.5–2.5 s | Prompts, hints, Show the way, captions and the chapter title fade away. Ambience and music duck to near-silence. Particles slow almost to a stop. The camera eases to frame what is about to change. Player input is held gently (the traveller stays or sits). |
| 2. Unfold | 4–8 s | The world changes **slowly**, one focal thing at a time, with a low swell rising underneath. At the peak (the "wow") the tune plays once. |
| 3. Wonder | 2–3 s | Nothing new. The image breathes. Near-silence or a held pad. |
| 4. Words | ~2.5 s fade in per line | The line fades in slowly: opacity 0→1, a soft blur (≈6 px→0) and a small rise, letter-spacing easing in. A two-beat line shows the first half, waits ~1.5 s, then the second half. The words are alone on screen (no captions, no prompts), centred, and stay ≥ 6 s after the last beat (or until the player moves on, where a scene asks for that). Then they fade out over ~2 s. |
| 5. Release | ~2 s | Ambience, particles and the HUD come back; the route is open; control returns. |

Reduced motion: no blur, rise or camera move; opacity fades only, same pacing. Screen readers: each line is announced when it appears.

The lines (two beats where marked with ·):
- Forest: "Some things are heard only · when everything else becomes quiet."
- Lake: "What you seek becomes visible · when you stop chasing it."
- Mountain: "You came a long way. · Were you ever far from it?"
- Valley: "Not every thought is a path." (one beat, after a 2–3 s pause following the light)
- Silent Sky (cliff): "You have looked everywhere. · Now it's time to look within."
- Clearing: "The Miracle was never somewhere else." then, after a beat, the invitation.

All other text (NPC lines, "This stone again.") also fades in and out softly; nothing on screen pops.

**Captions**: no visible captions during a Revelation (screen-reader announcements only). The tune is never captioned. Decorative captions are removed; keep only captions that carry gameplay meaning (e.g. a faint bell to the east).

## B. The tune
- **Only at the peak of each world's main Revelation: six times in the whole journey** (forest chime, lake, mountain summit, valley, cliff constellation, clearing awakening). No first-glimpse, NPC or loop triggers.
- **Lower and softer, a different instrument**: a soft bansuri-like flute, an octave lower (G4 → D5 → B4), slow breathy attack (~0.15 s), gentle vibrato fading in after ~0.3 s, a little breath noise, low-passed (~2–2.5 kHz), a soft room echo, quiet. The clearing may close the phrase on a held G4.

## C. The older traveller in every scene
He appears early in each world (met within a few seconds of walking), standing or sitting aside, and speaks his lines as the traveller comes near (each line fades in above him; Talk repeats them). His lines guide without solving:
- **Forest** (trailhead): "They say the Miracle is beyond the mountain." / "If you find it, you will know." / "The forest speaks softly. You have to stop to hear it."
- **Lake**: "I searched for years. Perhaps I was looking in the wrong way." / "Some hear it. Some see it. Some say it cannot be found." / "Water shows the most when it is left alone."
- **Mountain** (at the foot of the climb): "I reached the top once. I came down to look again." / "Up there, they say, you can see everything." / "The wind is strong today. Let it pass."
- **Valley** (at the entrance, before the fog): "Careful. The mist here has a way of bringing you back." / "Every path looks like the way." / "When you tire of walking, sit with the one who is still."
- **Silent Sky** (sitting a little way back from the cliff edge, gazing up): "I have walked every road there is." / "This is where they all end."
- **Clearing**: he is not here. The traveller is alone at the end.

(All of this is original copy, not a quotation; content owners should review it.)

## D. How to use Revelation (v2.2 foundation, 3 October 2026)

The forest (`src/scenes/ForestScene.ts`: `ringChime` / `unfoldChime` / `releaseChime`) and the lake (`src/scenes/LakeScene.ts`: `settleReveal` / `unfoldSettle` / `releaseSettle`) are the two reference implementations. Copy their shape. Shared code: `src/core/Revelation.ts` (read its header), `src/ui/Overlay.ts` (`reveal`), `src/audio/synths/motif.ts` (the tune). Do not edit the shared files; ask in your report.

### 1. The script

```ts
// in setup(): the world's main Discovery returns the revelation from onStart
this.found = new Discovery(this, {
  id: 'mountain-summit', zone: { x0, x1 }, verb: LINES.verbs.sit, name: MOUNTAIN_TEXT.seatName, hint: MOUNTAIN_TEXT.hintSummit,
  onProgress: (t) => this.anticipate(t),     // optional: your own early response (the shared anticipation is automatic)
  onStart: () => this.summitRevelation(),     // resolves when the revelation has released → onComplete
  restore: () => this.showSolved(),           // the completed state, instantly (reload never replays)
});

private summitRevelation(): Promise<unknown> {
  return this.revelation.run({
    id: 'mountain-summit',                    // debug log + revelation.log
    hush: 2,                                  // s (1.5–2.5)
    sit: true,                                // the traveller sits (default: stays standing)
    frame: { x: 2050, zoom: 1.0 },            // camera eases to centre on world x (traveller kept in view; none with reduced motion)
    sr: MOUNTAIN_TEXT.srReveal,               // what changes, for screen readers (nothing is shown)
    tune: { x: 2100 },                        // pan of the tune; { level: 'full', variant: 'clearing' } in the clearing
    unfold: async (r) => {                    // 4–8 s: one focal thing at a time, slowly
      this.tweens.add({ targets: this.fog, v: 0, duration: 3500, ease: 'Sine.easeInOut' });
      r.at(1200, () => this.light.grow());   // r.at(ms, fn): scene clock, skipped when cut short
      if (!(await r.wait(4800))) return;      // r.wait(ms) → false if skipped / aborted: stop
      r.peak();                               // THE TUNE (+ low swell): the "wow", once
      await r.wait(500);
    },
    wonder: 3,                                // s, nothing new: the image breathes
    words: MOUNTAIN_TEXT.words,               // ['You came a long way.', 'Were you ever far from it?']
    hold: 6.5,                                // s after the last beat (≥ 6)
    holdUntilMove: false,                     // true: control returns after `hold`, words stay until the traveller moves
    release: (r) => {                         // ~2 s: control is back; open the route
      this.exitOpen = true;
      this.light.startLeading();
      r.say(MOUNTAIN_TEXT.srRelease);
    },
  });
}
```

`run()` resolves `'done'`, `'skipped'` or `'aborted'` (scene shutdown). The handle `r` has `reduced`, `alive`, `peak(opts?)`, `wait(ms)`, `at(ms, fn)`, `tween(cfg)` (a promise), `say(text)` (screen readers) and `swell(level, s)` (the low pad).

### 2. What the base does for you
- **Anticipation** (automatic): while the traveller stands still in an idle Discovery's zone, the beds soften (to 0.5), particles slow, the vignette deepens a little and the HUD text recedes, in step with the 3 s build-up; moving away undoes it. Add your world's own early response in `onProgress(t)` (the forest's chime stirs, the lake's star line shows faintly).
- **Hush**: prompts / hints / Show the way / captions / the NPC line / the clue / the chapter title fade; ambience and music go to near-silence (`audio.hush`, its own gain stage: your `audio.duck` levels are kept underneath); particles almost stop; shooting stars are deferred; input is held; the pause button dims (still works).
- **Unfold**: the low revelation pad rises underneath; if you never call `r.peak()` the tune plays when `unfold` resolves.
- **Words**: `overlay.reveal(words)` (below), alone on screen, announced to screen readers beat by beat.
- **Release**: beds, particles, HUD and input come back; Show the way is re-offered if a discovery still wants it.
- **Robustness**: the pause menu and the background tab stop every wait (scene clock) and freeze the words; a reload restores the completed state through Discovery (the save is written when the reveal starts); Restart chapter / Exit abort cleanly. Reduced motion: no camera move, the words fade by opacity only, same pacing; make your own unfold dissolve instead of move, at the same pacing (see the forest's `gather`, the lake's stones).

### 3. Rules
- **The tune plays only through `r.peak()`**, once per world: forest chime, lake settle, mountain summit, valley realization, sky constellation, clearing awakening (`tune: { level: 'full', variant: 'clearing' }`: it closes on a held G4). `WorldScene.motif()`, `audio.tone()` and `audio.signature()` are gone; never call `audio.motif` directly. Every other tune call was removed from the valley, mountain, sky and clearing (first glimpses, the valley's loop pulses, the merge, the sky's warm star, the clearing's Settle tone and Skip): wire `r.peak()` at your revelation's peak.
- **Words**: each world's lines are in `src/data/text/<world>.ts` as `words` (one entry per beat; the valley one beat, the clearing one beat then the invitation). Use `revelation.run({ words })`, not `overlay.clue()` or `finalLineShow()`, for the realization. The valley's words come 2–3 s after the light (`wonder: 2.5`); it may use `holdUntilMove: true` in place of the held line.
- **Captions**: none during a revelation (`overlay.caption()` goes to screen readers only while hushed). Decorative captions are gone from every text file; what they described is now an `sr…` line passed to `services.overlay.announce()` / `sr` / `r.say()`. Keep a caption only if it carries gameplay meaning (the forest's "a faint chime, somewhere ahead"; the mountain agent may add one for a gust if it changes what the player should do).
- **Skip** (the clearing): `skip: { label: CLEARING_TEXT.skipReveal, onSkip: () => this.settledNow() }`: `onSkip` puts the world in its completed state at once; the words are dropped and a short release follows. No tune on Skip.
- Pacing: unhurried. Unfold 4–8 s, one change at a time, nothing popping; let the image hold through Wonder; the words always arrive alone.

### 4. The older traveller (§C)
`this.addNpc(x, y, TEXT.npc, { pose?: 'stand' | 'sit', near?, far?, faceLeft?, name? })` (WorldScene). He faces the traveller, speaks his lines in order as they come within `near` (190 px; each line fades in above him for 4.5 s, 1.5 s apart), falls silent if they go beyond `far` (340 px) and resumes later from the interrupted line; after all his lines (or once a revelation has begun in the scene) he speaks only when asked: Talk says the next line, or all of them again. The accessible route gets "Talk to the older traveller" automatically. A Discovery's stillness never starts while he is speaking nearby (it counts from the end of his line). Lines are in each text file as `npc: [...]`.
- **Forest**: at the trailhead (done).
- **Lake**: under the blossom tree just after the entry, before the shore, x 248 (done; `LakePoints.npc` can move him).
- **Mountain**: at the foot of the climb (a few seconds of walking from the spawn, beside the trail, before the first rise): `this.addNpc(x, y, MOUNTAIN_TEXT.npc)`.
- **Valley**: at the entrance, before the fog (where the traveller first stops, before the first copy peels out): `this.addNpc(x, y, VALLEY_TEXT.npc)`. His `#line` shares the element used by "This stone again.", so keep him clear of the loop area.
- **Silent Sky**: sitting a little way back from the cliff edge, gazing up: `this.addNpc(x, y, SKY_TEXT.npc, { pose: 'sit', faceLeft: false })` (sprite `common:npc-sit`).
- **Clearing**: no NPC. The traveller is alone at the end.

### 5. Forest and lake timings (as built; 60 fps, from the revelation's start)
| | Hush | Unfold → peak | Wonder | Words (beat 1 in, gap, beat 2 in, hold, fade) | Release | total |
|---|---|---|---|---|---|---|
| Forest chime | 0–2.0 s | 2.0–9.8 s: sway 1.5 s, slow chime from 2.5 s, light ring 2.9 s, fireflies gather one by one 3.4–9.7 s (0.75 s apart, 1.7 s glides, each link drawn in on arrival), peak 9.8 s | 10.3–13.3 s | 13.3–28.8 s (2.5 · 1.5 · 2.5 · 6.5 · 2.2) | 28.8–30.8 s | ~31 s |
| Lake settle | 0–2.0 s (sits) | 2.0–9.3 s: ripples calm 3.6 s, stars sharpen 2.6–6.8 s (0.28 s apart), stones rise 4.6–9.3 s (0.62 s apart, 1.6 s each), peak 9.3 s | 9.8–12.8 s | 12.8–28.4 s | 28.4–30.4 s | ~30 s |

A fresh forest → lake run plays the tune exactly twice (`__quest.audio.motifLog`). With `?debug=1` every phase is logged (`[revelation] …`); `__quest.scene().revelation.log` keeps them.

## E. Music (v2.3, owner 4 October 2026)
- **Music layer** (`src/audio/synths/music.ts`, built by AudioDirector per soundscape on the Music bus): a slow generative piece under each world's ambience, a new chord every ~9–17 s (pad voicing; sometimes a few tones rolled on felt piano / harp / glass, a low root, one or two pentatonic notes above), long open-air hall. Colours: forest warm (felt piano, Em9 · Cmaj7 · G add9 · D sus2), lake glassy, valley misty and sparse, mountain airy (breathy pad, harp), sky deep and wide (an E pedal under the sky's own skyPad), clearing tender, clearing-warm warmer. It replaces the old per-world pads (director pads, `lakePad`, `valleyPad`). Cross-fades between worlds (out ~6 s, in ~7 s); a Revelation hushes it and it rests (no new chords) until the release, then returns over ~5 s. G major / E minor only; struck notes never step G → D, so the tune's G–D–B never appears (`instruments.ts` checks and logs every note: `__quest.audio.musicLog`).
- **Lead-in** (`src/audio/synths/leadin.ts`): from the start of every Unfold, over the rising revelation pad, soft harp notes gather (0.6–1.5 s apart → ~0.3 s) and climb (D3 → D5) toward the expected peak (`LEAD_IN` in Revelation.ts: forest 3.9 s, lake 4.2, valley 4.9 (a little louder), mountain 7.4; sky: pad only, its star glints are its build-up; clearing: its own finale). At `r.peak()` it stops and rings under the tune (or closes on a soft rolled G6/9 chord where there is no tune). The lake's deferred peak: it eases off for the words and gathers again into the stones. A script can override with `leadIn` (or `false`).
- **Clearing finale** (`src/audio/synths/finale.ts`, `audio.finale()`): from the sit to the invitation, one piece and the loudest, fullest moment of the journey (bloom ≈ +10 dB over the other peaks): E minor pad at the sit → harp arpeggios from the Unfold (Em → C) → D sus2 in-breath with quickening, climbing arpeggios, a rising inhale and shimmer as the lights converge → at the bloom a full G add9 (pad, sub, choir "aah", low bells G2 · B2 · E3 · A3, a soft harp fall) and **the tune once more, slowly, on the low bell over it** (`variant: 'finale'`; to be confirmed with the owner: remove by setting the clearing's `tune.variant` back to 'clearing', which plays only the swell) → a quiet G add9 glow that carries the line and the invitation.
- **The final line** waits 5 s after the bloom (Wonder), fades in over 3 s with its own cue (an open "ooh", four harp notes rising), and stays (`holdUntil`) above the invitation, which follows ~3 s later, until a choice is made.
- **Lake**: hush → words 7.2 s (was 9.8 s): hush 1.6 s, calming 4.0 s, wonder 1.4 s.
