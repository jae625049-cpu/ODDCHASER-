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

walk and run drive gait cycles in place; authored path waypoints remain responsible for moving the actor through the set. Furniture sitting continues to use the existing explicit support/furniture anchor system.\n\npickup, receive, hold and food/drink actions attach a hand prop using the existing hand bone.
putDown, release and give detach it at a deterministic phase. drink defaults to cup, while
eat defaults to sandwich. Hand targets may be named rig landmarks or actor-relative points.
For two-actor interaction, author both actors with matching handshake cues and reciprocal
targetActor / targetAnchor values. Actor anchor targets include head, headTop, chest, hips, handL and handR.

## Wardrobe

wardrobe may override the outfit of supporting cast for a shot. It is explicit, deterministic,
and does not randomize between frames. The canonical hero outfit is deliberately ignored by
this override path; its identity remains governed by the protected cast/design lock.

## Runtime guarantees

- Frame-addressable and deterministic: no mutable animation clock or frame-order dependency.
- Existing walking/path gait remains the locomotion source.
- Existing two-bone arm IK solves the final wrist target.
- Existing hand props remain attached to the hand bone.
- Existing facial keyframes remain authoritative unless an action explicitly supplies an expression.
- No full episode render is triggered by this feature.
