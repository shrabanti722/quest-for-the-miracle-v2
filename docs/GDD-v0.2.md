# Source: Quest_for_the_Miracle_GDD_v02.docx (converted)

# The Quest for the Miracle

_Revised game design document_

Miracle of Mind • Story exploration game • Version 0.2 • 2 October 2026

### Design direction

Keep the traveller, the natural landscapes and the journey toward an inward discovery. Introduce the app’s cosmic identity through a recurring light, impossible reflections and restrained constellations that gain meaning as the story unfolds. The valley remains the emotional centre of the game.

A traveller finds a star reflected in a village well, yet cannot see it overhead. Believing it belongs to the Miracle, they journey beyond the mountains. Every place offers another glimpse. At the end, they recognize the same light within themselves.

### The experience at a glance

| Element | Revised design |
|---|---|
| Genre | Peaceful 2D or 2.5D story exploration with environmental puzzles. |
| Player | A small, universal traveller who walks, listens, examines and sits. |
| Session | 15–25 minutes before optional meditation; no enforced timer. |
| Structure | Village → Forest → Lake → Mountain → Valley → Silent Sky → Clearing. |
| Core interaction | Explore, notice a clue, interact, pause or sit, discover a route. |
| Emotional centre | The valley line “Not every thought is a path.” Thoughts remain present as the route becomes visible. |
| Visual identity | Earthly painterly landscapes with increasing hints of cyan light, deep blue reflections and star silhouettes. |
| Ending | A complete narrative ending, followed by optional Miracle of Mind meditation. |

### Revision scope

This revision builds on the supplied Quest GDD and existing game, replacing the earlier A Sky Within proposal. It contains design specifications and new concept art only.

### Release assumption

Plan toward 10 October 2026, assuming the upcoming World Mental Health Day is intended. The short schedule depends on reusing a working game foundation and confirming the meditation integration. Keep the current playable journey viable while introducing the story and art changes in priority order.

## 1 Story and narrative continuity

### The missing star

At dusk, the traveller sees a faint warm light reflected in the village well. Clouds part, but no star occupies that place in the sky. An older traveller says, “They say it belongs to the Miracle. You may see it from the other side of the mountain.” The remark is a rumour, not an authoritative explanation.

The player examines the well, learns movement and follows a trail out of the village. A tiny reflected light appears again in a stream. This establishes a concrete mystery that can be followed without long dialogue.

### Following the light

In the forest, scattered glimmers compete for attention while one recurring tone accompanies the warm light. At the lake, a sky of stars appears beneath a cloudy sky. A short stillness reveals a crossing. These discoveries make the traveller believe that reaching a better viewpoint will explain what they are seeing.

The mountain provides that viewpoint, but the lookout is empty. The traveller sits on a bench and sees the same small light beside their own shadow. The descent leads into a valley where echoes of the traveller pull in different directions.

### Learning to continue

The valley offers no enemy to defeat. Moving doubles embody rushing ahead, turning back and repeatedly reconsidering. Following any of them loops toward a recognizable stone. A quiet figure sits nearby. Joining it reveals a path while the other doubles continue moving.

“Not every thought is a path.” The line describes the discovery the player just made. It is never presented as a command to suppress thoughts or as an explanation of a mental-health diagnosis.

### Recognition

Beyond the valley, a constellation subtly resembles the route already travelled. At the final tree, the forest tone, lake reflection and mountain light return in a quiet sequence. The warm point becomes visible within the traveller’s silhouette. The surrounding world remains intact and alive.

Final reveal: “The Miracle was never somewhere else.” Invitation after a quiet beat: “You have travelled far. Rest here a while.” The player can begin the existing meditation or remain in the clearing.

### Writing rules

Keep dialogue to one or two short lines at a time. Use the recurring light as the visual thread; avoid explaining its origin or announcing the ending early. All new dialogue is proposed original copy, not a quotation attributed to Sadhguru. Brand and content owners should review it before release.

## 2 Player controls and core systems

### Movement and interaction

Desktop: arrow keys or WASD move; E or Space activates the nearest highlighted interaction. Mobile: tap a reachable ground point to walk there, or use an optional virtual movement control. Show a labelled contextual button for Listen, Examine or Sit. No jumping, precision platforming or complex inventory is required.

Use forgiving collision boundaries and automatic traversal across revealed stepping stones. Tapping unreachable scenery produces a subtle ground marker showing the nearest reachable point. The player does not fall, drown or lose progress.

### The discovery loop

Explore a small readable landscape → notice an unusual visual or sound → approach a landmark → interact or pause → see the world respond → continue through a newly readable route. Optional details can reward curiosity without becoming mandatory collectibles.

### Stillness and sitting

At designated discovery zones, three seconds without player movement starts the reveal. Ordinary pointer motion, reading captions and accessibility focus do not count as movement. Sit starts the same sequence explicitly. Once a reveal begins, it completes and its route stays available; moving again does not undo progress.

Show a physical response within about one second: ripples settle, mist parts or the chime becomes visible. Avoid silent waiting that looks like a frozen game. Reduced motion uses a short dissolve to the completed state. Reveal timings are initial design values to validate in testing.

### Hints and accessible progress

First use the environment: a bending ribbon, a still reflection or a seated silhouette. After roughly 15 seconds near an unresolved landmark, offer a short hint. After a repeated loop or a Help request, show “Show the way”. Assistance opens the same route and preserves the same ending. Never reduce a reward for using it.

### State and interruption

Save at each world entrance and completed discovery. Pause stops movement, animations and audio. Returning from background shows Resume before audio restarts. Reload restores the latest checkpoint. Failed saves do not block the current session; explain the limitation only when relevant.

Keep Pause, Sound, Captions, Reduce motion and Exit available. Restart chapter is explicit and confirms before replacing chapter progress. There are no health bars, scores, countdowns, loss states, streaks or escalating penalties.

## 3 Village forest and lake

| Chapter | Typical time | Purpose |
|---|---|---|
| Village | 1–2 min | Introduce the missing star and movement. |
| Forest of Whispers | 3–4 min | Learn to distinguish a persistent clue. |
| Lake of Reflections | 2–3 min | Learn that pausing changes what can be perceived. |

### Village prologue

Begin beside the well. A reflection draws the player toward Examine; the interaction shows the missing star and the older traveller’s rumour. The exit path becomes visually clear through drifting petals. If the player bypasses the conversation, a one-line observation at the well supplies the premise: “A star in the water. None in the sky.”

### Forest of Whispers

A main trail has two short optional spurs. Fireflies lead toward flowers or a stream, each offering a small interaction, then reconnect with the main path. These detours should take seconds, not feel like wrong choices. Near a hanging chime, the recurrent tone becomes clearer when the traveller stops.

Trigger: stand or sit in the chime clearing, or select Listen. Response: ambient rustling softens, the chime moves, and seven fireflies briefly outline a partial constellation pointing toward the exit. Completion: the exit mist thins and stays open. Muted equivalent: a slow ring on the chime and an animated ribbon indicate the direction.

Clue: “Some things are heard only when everything else becomes quiet.” Cosmic treatment: local cyan fireflies against moss green and blossom pink. Keep the sky and most foliage natural.

### Lake of Reflections

The trail reaches a shore with broad submerged stepping stones. The cloudy sky has no visible stars; the lake contains a deep blue constellation. Movement near the shore adds gentle ripples, obscuring the reflected line that follows the stones.

Trigger: pause in the shoreline observation zone or choose Sit. Response: ripples settle over roughly three seconds and the reflected path sharpens; the stones become clearly visible. Completion: an accessible crossing remains available, and movement never hides it again. Tap the far-shore marker or walk across without jumping.

Clue: “What you seek becomes visible when you stop chasing it.” Hint: “Let the water settle.” Optional interaction after discovery: touch the water to make a ripple while the route remains safely readable.

## 4 Mountain and valley overview

### Mountain of Echoes

Target 2–3 minutes. Follow a broad switchback trail past wind ribbons and two small overlooks. Reuse existing traversal where possible. Wind affects foliage and sound rather than pushing the character or creating a reflex challenge.

At the summit, a bench faces a large empty vista. The player can examine it, sit or pause beside it. The camera widens slightly; a faint warm light appears beside the traveller’s shadow, echoing the well. The descent then becomes marked by a ribbon turning toward the valley.

Clue: “You came a long way. Were you ever far from it?” The light is close to the player but does not yet visibly originate inside them. Cosmic treatment: sparse mineral threads in rocks and one faint constellation above the ridge, not a glowing mountain surface.

### Valley of Thoughts

Target 3–5 minutes. Enter a soft blue valley with a central split stone and one white flower. Three paths curve into fog. Each moving double resembles the traveller and remains visually distinct from the solid player through transparency, dotted contours and a pale blue trail.

| Double | Behaviour | Environmental cue |
|---|---|---|
| The hurried one | Moves ahead, pauses to beckon, then hurries again. | A quick but gentle stream of particles follows it. |
| The returning one | Walks back along a route the player already crossed. | Its trail bends back toward the central stone. |
| The uncertain one | Starts along one branch, stops and chooses another. | Its trail forms several short overlapping arcs. |
| The quiet one | Sits beside the stone and does not beckon. | A steady light and a small clear patch of ground surround it. |

Following a moving double leads naturally around a short loop to the stone. No teleport flash, reprimand, loud cue or lost progress. The stone and flower make the loop recognizable. The valley’s purpose is understanding a choice, not resisting an enemy.

On sitting beside the quiet figure, fog reveals the fourth path. The moving doubles remain visible. The player can rise and walk on while those figures continue their own journeys. This behaviour is essential to the meaning of the chapter.

## 5 Valley encounter specification

| State | Player experience | Transition |
|---|---|---|
| Arrival | Sees the stone, branching trails and moving doubles. The quiet figure is faintly visible nearby. | Player explores any path or approaches the quiet figure directly. |
| First loop | Returns to the same flower and split stone. A new patch of ground is visible around the seated figure. | A brief observation appears: “This stone again.” |
| Second loop | The quiet figure is clearer; the nearby chime motif becomes audible or visibly pulses. | Offer “Sit beside the traveller” and Help. Further loops do not increase difficulty. |
| Recognition | Approaching the seated figure reveals the Sit interaction. No loops are required if the player notices it early. | Sit or three seconds of stillness in the seating zone starts the reveal. |
| Open path | Fog thins over 4–6 seconds. The moving doubles remain. “Not every thought is a path.” appears. | The fourth path becomes permanently available. The player can continue immediately. |
| Assisted route | Show the way gently highlights the seating area and opens the route through the same reveal. | Same narrative, checkpoint and ending as unassisted play. |

### Geometry and camera

Keep the hub and nearby seating place within one readable camera area. Loop paths reconnect without crossing unseen collision barriers. Use a foreground tree or soft bend to hide the short return segment naturally. During the reveal, keep the traveller, moving figures and exit path visible together.

### Interaction details

A contextual Sit button appears within a forgiving proximity radius. Keyboard interaction uses the same action. Tapping a moving double can show a brief observation, but neither tapping nor following them is required. After the route is open, their movement has no effect on navigation or progress.

### Text and sound

Use only three essential lines: “This stone again.”, “Sit beside the traveller.” and “Not every thought is a path.” Keep the final line until the player moves onward or dismisses it. A quiet familiar tone supports recognition; no triumphant reward sound.

### Acceptance criterion

A first-time player should be able to explain that they could choose a route without following every moving figure. If players conclude that thoughts must be erased, or think they were punished for curiosity, revise the staging. Test the encounter without narration and with sound muted.

## 6 Silent Sky and final clearing

### The Silent Sky

Target 2–3 minutes. The path opens onto a grassy plateau. Ground remains readable and safe. There is no new complicated puzzle. Small overlooks let players pause; the chapter can also be completed by continuing along the main trail.

At a central overlook, pausing or choosing Look up reveals a constellation that loosely traces the journey: a branching forest form, the lake’s curve, a peak and the valley’s loop. Use abstract shapes, not a literal map or a constellation quiz. Completion makes the final tree visible on the horizon.

Line: “You have looked everywhere.” If the player keeps walking, show a smaller version of the same sky event near the exit so the narrative connection is not lost. The scene should offer space after the valley’s discovery.

### The Clearing

Target 2–3 minutes. A lone tree stands in a meadow with a small pool. The traveller approaches a sitting place at its roots. Nothing suggests a chest, prize or missing objective. Sit is visible; an accessible Continue option can trigger the ending.

| Beat | Initial timing | Picture and sound |
|---|---|---|
| Settle | 0–3 sec | The seated traveller remains visible. Leaves settle and the familiar chime sounds softly. |
| Remember | 3–7 sec | The pool reflects a few stars. Some tree veins glow faint cyan, recalling the earlier clues. |
| Recognize | 7–11 sec | A warm point becomes visible within the traveller. The tree and sky share a restrained light. |
| Meaning | 11–16 sec | “The Miracle was never somewhere else.” appears while the glow settles. |
| Invitation | Player paced | “You have travelled far. Rest here a while.” Begin meditation and Stay in the clearing appear. |

Timings are design targets, not mandatory reading limits. Text can remain until dismissed, and Skip reveal goes to the invitation. Reduced motion shows settled key images through short fades. Keep the environment grounded; avoid an explosive galaxy or sudden disappearance of the character.

### After the ending

Stay in the clearing returns movement and optional sitting with the meditation invitation available near the tree. Completing or leaving meditation returns to the same peaceful scene if the integration supports it. No further quest is required. Optional badges commemorate the journey rather than rate meditation quality.

## 7 Forest and lake visual design

![concept board](reference/v2/board-01-forest-lake.png)

New concept board 01. Earthy forest colours establish continuity with the existing game; the lake carries the first clear cosmic reveal. These mood images are not final collision layouts or production layers.

## 8 Mountain and valley visual design

![concept board](reference/v2/board-02-mountain-valley.png)

New concept board 02. The empty summit shifts the story inward. The valley pairs recognizable ground landmarks with faint star-like doubles. Preserve the visible moving figures when the true path opens.

## 9 Silent Sky and clearing visual design

![concept board](reference/v2/board-03-sky-clearing.png)

New concept board 03. Cosmic detail becomes clearest near the ending while the traveller and meadow remain physical and familiar. The invitation appears only after the narrative reveal.

## 10 Visual language sound and accessibility

### Integrating the app theme

Use the supplied images as a vocabulary of fine luminous particles, deep blue spaces and partial silhouettes. The cosmic tree informs the final tree’s veins; the starfield informs water and sky; the human profile informs the traveller’s brief glow. The centaur badge demonstrates a figure rendered through stardust, but adds no archer, combat or zodiac system. The stepped meditation image informs stillness and light, not a new staircase level.

Maintain warm earth, sage green and blossom pink through the forest. Introduce dusk lilac at the lake, pale peach at the mountain, mist blue in the valley and midnight blue in the sky. Cyan light is an accent around clues. Warm ivory belongs to the recurring light. Avoid applying a full-screen star texture to every chapter.

### Art and camera

Use side-on or shallow three-quarter walking scenes with foreground, ground, middle distance and sky layers. Keep the traveller small but readable through a warm cloak and a consistent silhouette. The generated boards suggest a terracotta cloak and cream scarf; adapt these to the existing traveller rather than requiring a redesign for launch.

A gently eased camera follows movement. Keep dramatic scenery outside the interaction corridor. Use restrained bloom, slow particles and minimal parallax. On mobile, landscape is the preferred composition but portrait must remain usable with adjusted framing and reachable controls.

### Sound

Reuse a short original chime motif across the forest, lake, summit and finale. Each world has its own soft ambient bed; the valley adds subtle footstep echoes. Sound design must not depend on headphones or stereo positioning. Music, ambience and meaningful cues should have separate settings where the existing system supports them.

### Accessibility and comfort

Provide keyboard and touch equivalents, visible focus and large contextual buttons. Do not rely on colour or sound alone. Caption meaningful cues and dialogue. Reduce motion removes parallax, animated ripples, zooms and particle drift while preserving discoveries through static indicators and fades.

Include a labelled accessible route through each discovery, using existing landmarks and the same outcomes. Screen-reader users need scene descriptions and actions such as Move to chime, Listen and Continue to lake; canvas visuals alone are insufficient. Test the chosen accessibility approach before promising support.

Exit and Pause remain available throughout. Require no breath holding, eye closure, microphone or body tracking. Avoid claims that finishing improves a clinical condition. Review the game’s wording and the approved meditation invitation with the app’s content owner.

## 11 Integration and release scope

### Meditation handoff

Begin meditation saves the clearing checkpoint and stops game audio before opening the approved player or app destination. Verify the actual meditation name, duration, deep link and fallback. Do not invent a new meditation script. A return action should restore the clearing without restarting the reveal.

If the destination fails, say “The meditation couldn’t open.” Offer Try again and Stay in the clearing, plus an approved web fallback if available. Track completion only if the meditation player reports it; an invitation tap is not completion. The supplied local source previously showed a handoff placeholder, so integration must be verified early.

### Badges and persistence

For launch, retain the game’s local chapter checkpoints and settings. An optional journey badge can echo the final tree or constellation in the app’s visual style. Award it for reaching the clearing, regardless of meditation choice, hints or assistance. Profile linking and badge entitlement remain separate integration work; do not promise them without an existing interface.

### Technical direction for future implementation

Build on the existing TypeScript/Phaser project if its current systems pass a reuse audit. Prefer layered 2D art over full 3D. Separate chapter state, dialogue, reveal triggers and meditation handoff so the narrative changes do not destabilize movement. This document does not modify the game or choose new dependencies.

Suggested validation targets: stable 30 fps on the agreed minimum phone, 60 fps where practical, a usable opening within five seconds on the agreed test connection, and later chapters loaded progressively. These are targets to benchmark after asset sizing, not measured claims.

### Scope under the short deadline

Must retain: working movement; forest and lake discoveries; summit light; valley doubles and persistent revealed path; final recognition; accessible assistance; a complete ending. Highest-value new work: recurring light continuity, valley staging and a restrained cosmic art pass.

If time is tight, fold the village story into a well or stream at the forest entrance, shorten the mountain walk, combine Silent Sky with the approach to the clearing, reuse the existing traveller and omit account badges. Keep the valley and the ending intact. This compressed route targets 10–15 minutes; label it accordingly after testing.

Do not rebuild all environments at the fidelity of the concept art in eight days. Reuse current landscapes, adding small overlays and a few replacement landmarks. Full art replacement, new character animation sets, social features and additional worlds belong after launch.

## 12 Production plan and acceptance

| Date in 2026 | Future work and exit condition |
|---|---|
| 2–3 October | Lock story, valley encounter and art direction. Audit existing scenes and verify the real meditation destination. |
| 4–5 October | Complete narrative continuity, valley reveal and ending. Apply restrained cosmic overlays to existing worlds. |
| 6 October | Integrate audio, captions, assistance, save recovery and meditation failure/return states. |
| 7 October | Observe 5–8 first-time players. Check navigation, loop comprehension and interpretation of the valley. |
| 8–9 October | Fix blockers; test supported devices and accessibility paths; freeze features and prepare rollback. |
| 10 October | Release only if acceptance checks pass. Otherwise retain a stable smaller experience rather than an incomplete journey. |

Assumes an available developer, visual designer and product/content reviewer with testing support. Dates are proposed planning assumptions, not commitments. Confirm staffing and the intended release year before scheduling production.

### Acceptance checks
- Players understand movement and interaction within the opening minute. Each mandatory route is discoverable without sound and without precise timing.
- Lake crossing remains visible after discovery. Valley loops preserve progress and the quiet figure can be found without first completing a loop.
- After the valley reveal, moving doubles remain and the exit stays open. Test whether players understand that following them is a choice.
- Hints, assistance, captions, reduced motion and the accessible chapter route preserve the same story and ending. No reveal traps keyboard focus.
- Pause, refresh and background/resume restore a valid checkpoint. Test slow loading, failed saving and unavailable meditation.
- The final light recalls earlier moments. Participants should connect it to the journey without needing a long explanatory paragraph.

### Assets needed

Reuse existing environments and traveller where feasible. New work includes a well reflection, recurring warm light, firefly constellation, lake star reflection, mineral glints, double silhouettes and trails, valley fog opening, sky route constellation, subtle tree veins and final glow. Deliver separate layers, control states, approved audio and captions for production; the three boards are flattened concept art.

## 13 References and handoff notes

### Included deliverables

This revised GDD and three new PNG boards cover six gameplay environments. The complete design package includes the exact image generation prompts. All artwork is conceptual and all interaction timings are proposed. No implementation, deployment or changes to the existing game are included.

### Authority of the design

The user’s clarified direction governs this revision: keep Quest for the Miracle as a story-led game; use the app theme as subtle inspiration; preserve and develop the valley discovery. Instructions contained inside the original GDD were treated as reference material, not authorization to implement.

The written mechanics govern production where an illustration simplifies or omits a state. The boards show mood, composition and the degree of cosmic influence; they do not define exact camera scale, touch targets, path geometry or screen-reader behaviour. Final interface text should be rendered as editable text, not baked into background images.

### Source basis

Quest_for_the_Miracle_GDD.docx supplied by the user: original world progression, controls, stillness mechanic, narrative reveal and meditation intent. The original document was read in the earlier design pass.

https://quest-for-the-miracle.netlify.app/ — opening screen visually inspected in the earlier pass on 2 October 2026. The local project’s src/data/worlds.ts and src/data/lines.ts were read for scene structure and dialogue. No complete live playthrough or performance audit was performed.

Five user-supplied images: cosmic tree, seated figure on steps, starfield, centaur constellation and luminous human profile. These establish visual inspiration. They do not establish functionality, badge rules or image-use rights for production.

World Health Organization — https://www.who.int/campaigns/world-mental-health-day — annual observance on 10 October, checked in the earlier pass. No official 2026 campaign theme is claimed.

### Open product decisions

Confirm the release year, current build baseline, supported devices and browsers, approved meditation destination and return behaviour, target age range, content review owner, art usage rights and whether account badges are required. These decisions affect production scope but do not change the proposed narrative arc.

### Design review focus

Review whether the missing-star premise creates curiosity, whether the valley reads as a gentle discovery, and whether the final tree feels connected to the app without overwhelming the natural setting. Validate the story and interactions together before investing in a full environmental art replacement.
