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
