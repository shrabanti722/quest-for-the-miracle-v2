MIRACLE OF MIND
The Quest for the Miracle
Game Design Document — PWA Concept
Visual direction reference: serene stylized fantasy, soft light, nature, spacious composition, contemplative exploration.
A beautiful world to explore — until the player discovers that the thing they were searching for was never outside them.
Design target: 15–25 minute web experience for Mental Health Day
1. Recommended Technical Direction
For this concept, use a small browser game engine rather than building the gameplay as ordinary Flutter widgets. The reason is not that Flutter cannot render a game; it can. The difference is that a game engine gives you the systems you will repeatedly need: a game loop, player movement, collision, camera tracking, sprite animation, particles, layered scenes, audio, transitions, input handling and level state.
Area
Flutter-based 2D
Small game engine
Best for
UI-led interactions, cards, choices, small animated scenes
Character movement, exploration, puzzles, camera, world interaction
Movement / collision
You build or add libraries
Native concept
Camera &amp; parallax
Possible, but custom work
Straightforward
Particles / ambient effects
Possible
Designed for it
Scene / level management
Usually custom
Built around scenes
PWA fit
Flutter Web can be installed as a PWA
Browser-native engines are excellent PWA targets
Initial learning curve
Lowest for a Flutter developer
Moderate
Long-term game iteration
Gets cumbersome as mechanics grow
Much easier
Recommended stack
For the PWA, my first choice would be TypeScript + Phaser for the game layer. Phaser is intentionally built for browser games, works well with 2D/2.5D scenes, and suits this project's roaming character, parallax landscapes, particles and environmental puzzles. The experience can still visually resemble your reference image by using painted/stylized layered backgrounds, animated foliage, lighting overlays and depth/parallax.
If staying in Dart is a major priority, Flutter + Flame is a viable second choice. Flame gives Flutter a game loop, components, input, camera and collision. I would choose it mainly if keeping the codebase and developer workflow in Flutter outweighs the benefits of a browser-first stack.
Option
When I would choose it
Phaser + TypeScript
Best overall fit for this PWA; browser-first, game-centric, efficient for exploration mechanics.
Flutter + Flame
Best if Dart/Flutter reuse, team familiarity, or integration with an existing Flutter web shell is the dominant constraint.
Plain Flutter UI
Only if the experience becomes mostly tap/choice/story screens rather than freely roaming through a world.
Full 3D engine / WebGL scene
Only if the project explicitly needs real 3D camera movement. It adds asset, performance and production cost that this concept does not require.
Design it to feel 3D; do not require it to be technically 3D.
2. High Concept
Working title
The Quest for the Miracle
One-line pitch
A peaceful exploration game in which a traveller crosses a series of magical landscapes searching for something everyone calls “the Miracle” — only to discover at the end that the Miracle was within them from the beginning.
Experience goals
Create curiosity first; do not reveal the philosophical message too early.
Make exploration feel peaceful, beautiful and gently mysterious rather than stressful.
Let the player experience the value of attention and stillness through mechanics, not lectures.
Make the final reveal feel earned because earlier mechanics quietly prepared the player for it.
Transition naturally from game state into a Miracle of Mind meditation.
Target session
A complete run should take approximately 15–25 minutes before the optional meditation. The game should be completable in one sitting and require no prior gaming experience.
Core emotional arc
Curiosity
Wonder
Effort
Uncertainty
Stillness
Recognition
Design pillars
Exploration without urgency — no timers, no combat, no fail state.
Stillness is gameplay — some discoveries occur only when the player stops moving.
Nature communicates — wind, water, light, sound and space carry clues.
Minimal text — short lines with room for the player to interpret.
The journey turns inward — early progress is physical; late progress becomes perceptual.
3. Player, Controls &amp; Core Loop
Player character
A small traveller whose design feels universal rather than heavily individualized. A cloak, simple satchel and subtle glowing motif can make the character readable at small scale. The player should be visually small against the environment so the world initially feels larger than them.
Controls
Desktop: WASD / arrow keys to move; Space or E to interact.
Mobile: virtual thumb control or tap-to-move; contextual interact button.
No complex inventory management.
No precision platforming; traversal should feel forgiving.
Core loop
1. Explore
Move through a beautiful environment and follow visual or audio curiosity.
2. Notice
Observe something unusual: light, reflection, wind, sound, footprints, a character or a landmark.
3. Interact
Complete a short environmental puzzle or meaningful action.
4. Become still
At selected moments, progress requires the player to stop moving and notice what changes.
5. Reveal
Receive a clue about the Miracle and open the path to the next environment.
The signature mechanic: stillness
The player is never explicitly told at the beginning that standing still is important. Instead, the world teaches it gradually. At first, movement creates progress. Later, movement creates noise. Eventually, the player understands that certain things can only be perceived when they stop.
Flowers open after several seconds of stillness.
A distant sound becomes audible only when footsteps stop.
Water reflections become readable when ripples settle.
Fog briefly parts around a still character.
Stars appear one by one while the player remains motionless.
The final reveal happens only after the player stops searching.
Failure model
There is no death, health bar or hard fail state. A wrong action produces feedback, not punishment. If the player is stuck, environmental hints gradually become clearer.
4. World &amp; Narrative Structure
The entire journey should feel like one continuous pilgrimage through a stylized natural world rather than disconnected game levels. Color, sound and density gradually simplify as the player approaches the final realization.
Prologue — The Rumour
Environment: A quiet village / trailhead   |   Inner theme: Curiosity
The player hears that somewhere beyond the valley exists something called the Miracle. Everyone describes it differently. An old traveller gives one instruction: “If you find it, you will know.”
Gameplay: Learn movement and interaction. Follow drifting petals toward the forest.
Clue: No clue text yet; the mystery itself is the hook.
World 1 — Forest of Noise
Environment: Dense flowering forest   |   Inner theme: Attention
The forest is beautiful but full of competing sounds, movement and small distractions. Several false glimmers lead off the main path.
Gameplay: The player follows the one sound that remains consistent. When they stop, background sounds soften and a faint bell / tone becomes clear.
Clue: “Some things are heard only when everything else becomes quiet.”
World 2 — Lake of Reflections
Environment: Still lake at golden light   |   Inner theme: Stillness
The route ends at a lake. The next path is invisible. Walking near the water creates ripples; movement keeps the surface unreadable.
Gameplay: The player must stop long enough for the lake to settle. A reflected constellation / path appears and points toward a hidden crossing.
Clue: “What you seek becomes visible when you stop chasing it.”
World 3 — Mountain of Effort
Environment: High cliffs and windswept pines   |   Inner theme: Striving
Everything suggests the Miracle must be at the summit. The player climbs, solves simple route puzzles and reaches a dramatic peak.
Gameplay: At the summit there is no treasure. Only the entire landscape below. A small light that seemed far away earlier is now visible near the player.
Clue: “You came a long way. Were you ever far from it?”
World 4 — Valley of Doubt
Environment: Soft fog, branching paths   |   Inner theme: Thought
The valley generates several ghostlike versions of the traveller, each moving toward a different path.
Gameplay: Following any moving double loops the player back. The only double that does not mislead them is the one that sits quietly. Standing beside it clears the fog.
Clue: “Not every thought is a path.”
World 5 — The Silent Sky
Environment: Open plateau beneath a vast night sky   |   Inner theme: Awareness
The UI fades. Music becomes sparse. There are no collectibles or obvious goals. The player walks under a huge sky.
Gameplay: When the player stops, stars emerge slowly and arrange into a subtle circular pattern around the character rather than above a distant destination.
Clue: “You have looked everywhere.”
Finale — The Clearing
Environment: Open luminous meadow / lone tree   |   Inner theme: Recognition
The player reaches the supposed final destination. There is no chest, shrine or object called Miracle.
Gameplay: After a period of stillness, all earlier visual motifs return as light moving inward toward the character. A warm light appears within them.
Clue: “The Miracle was never somewhere else.”
5. Puzzle &amp; Interaction Design
Puzzles should be intuitive, tactile and metaphorically connected to the environment. The player should feel observant, not tested.
World
Puzzle
Player learns
Implementation note
Forest
Sound trail
Quiet makes subtle signals perceptible
Spatial audio + ambient volume ducking
Lake
Settle the water
Movement can obscure perception
Ripple shader / animated overlay + stillness timer
Mountain
Reach the summit
Effort does not guarantee the thing sought
Simple traversal and route choices
Valley
Ignore moving doubles
Not every mental impulse needs following
Ghost paths + reset loop
Silent Sky
Do almost nothing
Awareness can deepen without action
Progressive star reveal while idle
Finale
Stop searching
The object of the quest is inward
No visible objective; visual motifs converge on player
Optional micro-interactions
Brush past tall grass and flowers; they bend and slowly return.
Sit on selected rocks or benches, purely voluntarily.
Follow fireflies that sometimes lead nowhere; curiosity without reward is acceptable.
Touch water to create ripples.
Ring a small wind chime and hear its sound travel into the landscape.
Collect no currency. If collectibles are used at all, make them optional visual memories rather than progression requirements.
Hint philosophy
The first hint should always come from the world itself. Only after repeated inactivity should a small text hint appear. For example, at the lake the player first sees ripples, then notices the reflection sharpening when movement slows, and only later receives a subtle prompt such as “Let the water settle.”
6. Visual &amp; Audio Direction
Visual target
Use the supplied reference as the north star: a stylized, painterly fantasy landscape with soft volumetric-looking light, rounded forms, flowering trees, dramatic silhouettes and calm color transitions. The scene should feel rich but not visually noisy.
Keep
Avoid
Large peaceful vistas
Busy HUD
Stylized trees and rocks
Loot icons and reward explosions
Pink blossoms / petals
Combat language
Soft mist and depth
Hyper-realistic textures
Water, reflections and gentle particles
Hard-edged sci-fi UI
Warm sun / cool shadow contrast
Excessive bloom
Small player silhouette
Constant camera shake
Subtle magical glow
Visual clutter around objectives
2.5D approach for the PWA
Rather than building full 3D worlds, construct each environment from several depth layers: foreground foliage, playable ground, midground trees/rocks, distant mountains and sky. Move the layers at different speeds as the camera follows the player. Add particles, fog, light gradients and small animated elements. This can reproduce much of the emotional quality of the reference while keeping loading time, memory usage and asset production manageable.
Camera
Side-on or shallow 3/4 perspective.
Slow camera easing; never snap aggressively.
Occasional controlled zoom-out at vistas.
At the finale, gently move the camera inward rather than using a cinematic cut.
Sound
Footsteps should be soft and material-specific.
Each world gets a distinctive ambient bed rather than a continuous melody.
Music becomes progressively sparser across the journey.
Silence is intentional and should not be filled constantly.
The final sound motif should reuse a tone heard faintly in the first forest, revealing that it was present all along.
7. UI, Narrative Text &amp; Ending
HUD
Keep the gameplay HUD almost invisible. During exploration, show only contextual interaction prompts when necessary. No score, health, minimap or quest checklist.
Narrative style
Use brief lines, never long dialogue boxes. NPCs can disagree about what the Miracle is so the game preserves mystery. No character should explain the ending in advance.
“They say the Miracle is beyond the mountain.”
“I searched for years. Perhaps I was looking in the wrong way.”
“Some hear it. Some see it. Some say it cannot be found.”
“If you find it, you will know.”
Final reveal sequence
The player enters the final clearing. There is no object to collect.
The environment becomes almost completely still.
If the player keeps moving, nothing special happens. The world simply waits.
When the player becomes still, motifs from previous worlds return: the forest tone, lake reflection, mountain light, valley mist and stars.
Those elements gradually orient toward the player rather than toward a destination.
A soft glow appears within the character.
The interface fades to a single line: “The Miracle was never somewhere else.”
After a quiet beat, show one simple invitation: “Experience it.”
Transition seamlessly into the Miracle of Mind meditation.
The ending should feel like recognition, not a plot twist.
Post-meditation
After the meditation, return briefly to the same clearing in daylight or warmer light. The player may move around, but there is no new quest. A single option can return to the main Miracle of Mind experience.
8. PWA Technical &amp; Production Plan
Suggested architecture
Layer
Responsibility
PWA shell
Installability, routing, loading screen, offline caching strategy, analytics/consent if used.
Game engine
Scenes, movement, camera, collisions, animation, puzzle state, particles, audio.
Asset pipeline
Compressed WebP/AVIF backgrounds, spritesheets/atlases, optimized audio.
Narrative data
Small JSON/TypeScript structures for clue text and world state.
Meditation handoff
Transition from game scene to the existing meditation playback experience.
MVP first
Do not build all worlds immediately. Build a vertical slice consisting of the Forest + Lake + a temporary ending. If walking, camera movement, stillness detection, ambient sound and one reveal feel good, the remaining worlds become a content-production problem rather than a fundamental technology risk.
Vertical slice checklist
One playable character with idle / walk animation.
One scrolling environment with 4–6 depth layers.
Camera following with subtle parallax.
Collision boundaries.
Keyboard + mobile touch controls.
Stillness detector.
One environmental puzzle.
One clue reveal.
Ambient audio and footstep audio.
Scene transition.
PWA installability and acceptable mobile loading.
Performance targets
Target stable 60 fps on modern phones; gracefully tolerate 30 fps on weaker devices.
Avoid giant full-resolution transparent images when a smaller atlas or opaque layer works.
Lazy-load later worlds instead of downloading the entire experience before play.
Preload the next scene while the player approaches the current scene's exit.
Offer reduced particle density / effects based on device performance.
Respect mobile browser audio-start restrictions by beginning audio after an explicit user interaction.
Accessibility
Support keyboard and touch.
Do not make essential clues depend only on color.
Provide captions for meaningful spoken/audio cues.
Allow music, ambience and effects to be controlled separately.
Provide a reduced-motion option for parallax/particles if practical.
Avoid requiring fast reflexes or precise timing.
9. Scope, Assets &amp; Milestones
Core asset list
Player: idle, walk/run, sit/meditate, reveal animation.
Environment layers for 5 worlds + finale.
Trees, rocks, grass, flowers, petals, water, fog and star particles.
Interactive props: chime, reflective water zone, path markers, summit landmark.
Ghost/double character effect for Valley of Doubt.
UI: loading screen, interaction prompt, short clue card, settings, final CTA.
Audio: footsteps, ambience per world, signature tone, transition cues, light music stems.
Recommended milestone sequence
Milestone
Goal
Exit condition
M1 — Greybox
Prove movement, camera and scene dimensions
Walking around already feels pleasant
M2 — Vertical slice
Forest + Lake with final temporary reveal
Stillness mechanic feels understandable without explanation
M3 — Art lock
Finalize visual language and asset pipeline
One scene matches the intended emotional quality
M4 — Content build
Mountain, Valley, Silent Sky
Entire journey playable start to finish
M5 — Finale + meditation
Implement the inward reveal and handoff
Ending feels seamless and restrained
M6 — PWA polish
Performance, mobile controls, loading, accessibility
Stable on target browsers/devices
M7 — User test
Observe first-time players without coaching
Most players complete puzzles and understand the final connection
Testing questions
Do players understand how to move within the first 15 seconds?
Do they discover stillness rather than feel that the game has frozen?
Does the game remain enjoyable without scores or collectibles?
Does the final reveal feel earned rather than explained?
Do players naturally want to continue into the meditation?
Does the experience load quickly enough on mobile data?
What not to build in v1
Open world map
Combat
Character upgrades
Complex inventory
Procedural generation
Online multiplayer
Full 3D navigation
Branching narrative endings
Large collectible system
10. Immediate Next Steps
The next goal is not to create five beautiful worlds. It is to answer one question: can 60–90 seconds of walking through this world already feel peaceful, tactile and intriguing?
Choose the runtime: Phaser + TypeScript (recommended) or Flutter + Flame if Dart reuse is the priority.
Greybox one horizontal scene roughly 2–3 screen widths long.
Add a tiny character with idle and walk animations.
Add 4–6 parallax layers based on the reference aesthetic.
Implement a 3-second stillness detector.
When still, make petals slow, ambience soften and one hidden light appear.
Add a short clue and exit to a second scene.
Test on desktop Chrome and at least one real phone.
Only after the interaction feels good, begin final environment art production.
Prototype success criterion
A player should be able to walk for one minute, stop for three seconds, see the world respond, and immediately want to know what else this world is hiding.
Current design decision
Proceed as a 2D/2.5D exploration PWA with a game engine. Preserve the visual feeling of the reference through layered art, depth, lighting, particles and environmental animation rather than committing to full 3D.
END OF GDD — v0.1