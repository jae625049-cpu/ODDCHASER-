# ODDCHASER Character Performance Engine

This layer adds a declarative, deterministic action vocabulary without changing the protected
character mesh construction or canonical cast source.

## Shot schema

An actor may declare a performance array. All times are shot-relative seconds; the episode
director resolves word cues before they reach the actor evaluator.

~~~json
{
  "id": "merchant",
  "performance": [
    { "t": 0.25, "type": "pickup", "hand": "R", "target": [0, -0.42, 0.28], "prop": "cup", "duration": 1.0 },
    { "t": 1.5, "type": "drink", "hand": "R", "prop": "cup", "duration": 1.3 },
    { "t": 3.0, "type": "handshake", "hand": "R", "targetActor": "hero", "targetAnchor": "handR", "duration": 0.9 }
  ]
}
~~~

Supported action types: walk, run, sit, stand, reach, pickup, hold, putDown, release, drink,
eat, wave, point, handshake, give, receive, hug, push, punch, block, dodge, kick, talkGesture.

The cinematic director conservatively recognizes explicit physical verbs in narration (for example,
"picked up", "drank", "ate", "waved", "shook hands", "sat down", and "stood up") and creates
shot-relative action cues for the hero and relevant visible partner. Manually authored performance
arrays take precedence. Walk/run actions reuse authored path waypoints when present and switch
the route segment to the requested gait. Without a route, the character performs the gait in place
rather than being sent along an unvalidated path through scene geometry.

Furniture sit/stand cues use the actor's existing support/furniture anchor. A sit cue captures the
actor at the path position where sitting begins, blends into the seated rig, and a later stand cue
blends out through the authored furniture exit offset.

pickup, receive, hold and food/drink actions attach a hand prop using the existing hand bone.
When a matching placed shot prop exists, the director resolves its world position into actor-local
IK space; the nearest matching static world instance is hidden while held, preventing a duplicate
copy on the table and in the hand. putDown, release and give detach it at a deterministic phase.
A released world prop reappears at its authored anchor. drink defaults to cup, while eat defaults
to sandwich. Hand targets may be named rig landmarks, placed props or actor-relative points.
For two-actor interaction, author both actors with matching handshake cues and reciprocal
targetActor / targetAnchor values. Actor anchor targets include head, headTop, chest, hips, handL and handR.

## Wardrobe

wardrobe may explicitly override the outfit of supporting cast for a shot. wardrobePreset
selects one deterministic preset: casual, sporty, formal, work, winter, rain, medical or chef.
A custom wardrobe override is applied after the preset. Presets never randomize between frames.
The canonical hero outfit is deliberately ignored by both override paths; its identity remains
governed by the protected cast/design lock.

Example: set wardrobePreset to "formal" for a supporting actor, or combine wardrobePreset "work"
with a one-off wardrobe override such as { "topColor": "#725A40" }.

## Runtime guarantees

- Frame-addressable and deterministic: no mutable animation clock or frame-order dependency.
- Existing walking/path gait remains the locomotion source.
- Existing two-bone arm IK solves the final wrist target.
- Existing hand props remain attached to the hand bone.
- Existing facial keyframes remain authoritative unless an action explicitly supplies an expression.
- No full episode render is triggered by this feature.
