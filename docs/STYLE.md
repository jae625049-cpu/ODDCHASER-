# ODDCHASER visual style guide

The visual identity is a cinematic 3D animated world built around one consistent pure-black Stickman. Use the existing Remotion + Three.js engine; all environments and movement should be created as actual 3D geometry and animation, not still images.

## 1. The hero

- A matte-black spherical head and fully black stick body, with the established cream crescent edge and small white line-art facial features.
- No clothing, coloured trim, white shoes or wardrobe variants. The hero's silhouette must remain recognisable across every scene.
- Facial expressions should be subtle but readable: shock, curiosity, determination, fear, relief and warmth. Match them to narration cues.
- Limbs and hands remain black. Maintain consistent head/body proportions and rig scale.

## 2. Environments

Build a specific world for each story beat. Existing Episode 001 sets include a modest night apartment, luxury showroom, penthouse, private jet cabin, neighbourhood restaurant, children's hospital corridor and hospital exterior. Each set should contain context-appropriate furniture, architecture, signs, lighting and background activity.

Avoid unrelated stock dressing. Keep persistent objects spatially consistent within a scene. Use materials, reflections, windows, practical lamps and atmospheric lighting to establish place and time of day.

## 3. Cinematography

- Compose for 1920×1080, using close/insert shots for emotional and story details, medium shots for interaction, wide/establishing shots for locations and scale.
- Use motivated push-ins, tracking, pans, controlled orbits and parallax. Motion must be smooth and physically legible.
- A minor camera shift in the same environment should flow, not snap-cut. For a real cut, change shot size, angle or location clearly.
- Keep the subject readable; avoid extreme wide-angle distortion unless narratively justified.
- Use shallow depth cues through composition and lighting rather than relying on unreadable blur.

## 4. Animation and acting

Every shot should contain intentional motion: breathing/idle micro-movement, eye direction, facial animation, hand gestures, weight shifts, walk cycles, interaction with props, or environmental motion. Do not animate randomly. Use the episode timing cues so actions land on the exact narrated words.

Characters must touch and hold props plausibly. Vehicles, doors, phones, monitors, emergency lights and other featured objects should have purposeful animated states. Avoid clipping, floating, interpenetration and frozen poses.

## 5. Lighting and grade

Use time-appropriate palettes: warm practical interior light, cool night windows, wet-street reflections, clinical emergency lighting, and sunrise warmth where the story calls for it. Maintain readable black silhouettes against the background. Use the existing rim/crescent treatment without tinting the hero's black ink into navy or purple.

## 6. Typography and graphics

Use only local/system fonts; never make the render depend on Google Fonts network requests. Keep on-screen typography minimal, legible and correctly spelled. UI text (bank balances, countdowns, hospital screens) should appear only when supported by the story. Avoid accidental labels, watermarks and channel branding.

## 7. Sound and narration

The user supplies the final MP3 and matching SRT. Preserve the MP3 exactly as the master narration; do not regenerate it, rewrite it or time-stretch it automatically. Music and sound effects may be mixed underneath if present, but must not mask narration. Verify the final MP4 audio and picture duration before delivery.

## 8. Automatic camera language and background crowds

- For a shot whose camera move is intentionally unspecified, use `"move": "auto"`. The deterministic camera planner resolves the full episode timeline before frame rendering, selects a restrained move based on shot size and cast size, avoids adjacent repeats where possible, and gives the same result even when Remotion renders frames out of order. Explicit authored moves remain authoritative.
- Do not assign `auto` to a camera shot that relies on a custom camera path or a precise staged move. Keep those paths explicitly authored.
- Optional `crowd` creates efficient instanced background figures. Example:

```json
"crowd": {
  "count": 28,
  "center": [0, 0, -7],
  "width": 14,
  "depth": 3,
  "palette": ["#3979a8", "#c58b32", "#4b8c69", "#8a5e9e"],
  "seed": 41,
  "activity": "idle",
  "scale": 0.82
}
```

- Keep crowds in the background, outside the hero's action area and registered furniture/camera paths. The engine clamps counts and dimensions to protect render memory. Use `activity: "walk"` only where the story calls for background movement.
- Cinematic lighting uses a key light plus soft fill and rim lights. Do not solve a dark scene by globally raising exposure: change its palette or add a motivated practical light in the set.
