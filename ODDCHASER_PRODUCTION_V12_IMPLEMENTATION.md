# ODDCHASER production engine v12 — implementation notes

This release is an additive production-engine update on the mainline code path.

## Changes
- Fixed the character-style QC parser so it reads every skeleton dimension from the actual multi-property `DIM` object. This resolves the CI false negative for `shin` while retaining the original proportion and silhouette assertions.
- Wide, full and establishing camera-safe-frame scoring now considers all visible actors in the shot (up to the director's six-actor scoring cap), even when the authored camera target names only the hero. Close-ups, inserts and other tighter framings still honour their explicit target.
- Added timed hand attachment for world props. An `attachTo` string attaches a prop to an actor's right hand from the start of the shot; a keyed `attachTo` timeline supports left/right hand changes and hand-offs between actors. Optional offsets are actor-local and rotate with the holder. Key times accept the same SRT word-cue syntax used by other shot elements.
- Added deterministic regression tests for group-safe framing and prop hand-offs; both are included in `npm test`.

## Example
```json
{
  "type": "phone",
  "attachTo": [
    { "t": 0, "id": "hero", "hand": "R", "offset": [0, -0.03, 0.08] },
    { "t": "@hands it over", "id": "merchant", "hand": "L", "offset": [0, -0.02, 0.06] }
  ],
  "color": "#75c8ef",
  "scale": 1
}
```

The actual prop mesh, actor hand anchors, narration word cues and shot clock drive the same frame-evaluation path as the rest of the episode scene. No episode render is started by these changes.
