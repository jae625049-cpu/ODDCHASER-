/**
 * Deterministic, frame-addressable character action planner.
 *
 * This module is renderer-independent: it converts declarative action cues into a sampled
 * action state. The actor rig applies the pose/IK result and the renderer attaches held props.
 */
export const CHARACTER_ACTIONS = Object.freeze([
  "walk", "run", "sit", "stand", "reach", "pickup", "hold", "putDown", "release",
  "drink", "eat", "wave", "point", "handshake", "give", "receive", "hug",
  "push", "punch", "block", "dodge", "kick", "talkGesture",
]);

const DEFAULT_DURATION = Object.freeze({
  walk: 1, run: 0.8, sit: 0.8, stand: 0.8, reach: 0.7, pickup: 1.05,
  hold: 0.2, putDown: 0.9, release: 0.3, drink: 1.35, eat: 1.5,
  wave: 1.1, point: 0.8, handshake: 1.0, give: 0.9, receive: 0.9,
  hug: 1.2, push: 0.65, punch: 0.58, block: 0.7, dodge: 0.75,
  kick: 0.72, talkGesture: 1.2,
});

const POSE_FOR_ACTION = Object.freeze({
  sit: "sit", stand: "stand", reach: "reach", pickup: "reach", putDown: "reach",
  drink: "drink", eat: "eat", wave: "wave", point: "point", handshake: "handshake",
  give: "holdOut", receive: "reach", hug: "hug", push: "push", punch: "punch",
  block: "block", dodge: "dodge", kick: "kick", talkGesture: "explain",
});

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (v) => {
  const x = clamp(v);
  return x * x * (3 - 2 * x);
};

function durationOf(action) {
  const value = Number(action.duration);
  return Number.isFinite(value) && value > 0.05
    ? Math.min(30, value)
    : DEFAULT_DURATION[action.type] || 0.8;
}

function handOf(action) {
  return action.hand === "L" || action.hand === "both" ? action.hand : "R";
}

/**
 * Resolve one action at time t and replay prop attach/release events from the shot start.
 * The result is deterministic for arbitrary frame order and never mutates episode objects.
 */
export function sampleCharacterPerformance(actions, t, baseHeld = {}) {
  const keys = Array.isArray(actions)
    ? actions.filter((a) => a && CHARACTER_ACTIONS.includes(a.type) && Number.isFinite(Number(a.t)))
      .slice().sort((a, b) => Number(a.t) - Number(b.t))
    : [];

  const heldProps = { ...(baseHeld || {}) };
  let supportEnterAt;
  let supportEnterDuration;
  let supportReleaseAt;
  let supportReleaseDuration;
  for (const action of keys) {
    const start = Number(action.t);
    if (start > t) continue;
    if (action.type === "sit") {
      supportEnterAt = start;
      supportEnterDuration = durationOf(action);
      supportReleaseAt = undefined;
      supportReleaseDuration = undefined;
    } else if (action.type === "stand") {
      supportReleaseAt = start;
      supportReleaseDuration = durationOf(action);
    }
  }
  const supportTiming = {
    supportEnterAt,
    supportEnterDuration,
    supportReleaseAt,
    supportReleaseDuration,
  };

  for (const action of keys) {
    const start = Number(action.t);
    const duration = durationOf(action);
    const u = (t - start) / duration;
    const hand = handOf(action);
    const prop = action.prop || (action.type === "drink" ? "cup" : action.type === "eat" ? "sandwich" : undefined);

    let attachAt = Infinity;
    if (action.type === "hold") attachAt = 0;
    if (action.type === "pickup") attachAt = 0.62;
    if (action.type === "receive") attachAt = 0.72;
    if (action.type === "drink" || action.type === "eat") attachAt = 0.12;

    if (prop && u >= attachAt) {
      if (hand === "both") {
        heldProps.L = prop;
        heldProps.R = prop;
      } else {
        heldProps[hand] = prop;
      }
    }

    if ((action.type === "putDown" || action.type === "release") && u >= 0.72) {
      if (hand === "both") {
        delete heldProps.L;
        delete heldProps.R;
      } else {
        delete heldProps[hand];
      }
    }
    if (action.type === "give" && u >= 0.82) {
      if (hand === "both") {
        delete heldProps.L;
        delete heldProps.R;
      } else {
        delete heldProps[hand];
      }
    }
  }

  const active = [];
  for (const action of keys) {
    const duration = durationOf(action);
    const u = (t - Number(action.t)) / duration;
    if (u < 0 || u > 1) continue;
    const blendIn = clamp(Number(action.blendIn) || 0.18, 0.04, 0.48);
    const blendOut = clamp(Number(action.blendOut) || 0.2, 0.04, 0.48);
    const envelope = Math.min(smooth(u / blendIn), smooth((1 - u) / blendOut));
    const intensity = clamp(Number(action.intensity) || 1, 0.05, 1.5);
    const pulse = action.type === "punch" || action.type === "kick" ? Math.sin(Math.PI * u) : 1;
    active.push({ action, u, hand: handOf(action), weight: clamp(envelope * pulse * intensity) });
  }

  if (!active.length) return { heldProps, ...supportTiming };
  active.sort((a, b) => b.weight - a.weight || Number(b.action.t) - Number(a.action.t));
  const chosen = active[0];
  const action = chosen.action;
  const type = action.type;
  const u = chosen.u;
  const hand = chosen.hand;
  const pose = action.pose || POSE_FOR_ACTION[type];

  let handPose;
  let reachTo;
  let mouthOpen;
  let wavePhase;

  if (type === "reach" || type === "pickup" || type === "receive") {
    reachTo = action.target || "chest";
    handPose = type === "pickup" && u >= 0.62 ? "fist" : "open";
  } else if (type === "putDown") {
    reachTo = action.target || "chest";
    handPose = u >= 0.68 ? "open" : "fist";
  } else if (type === "drink" || type === "eat") {
    reachTo = "mouth";
    handPose = "fist";
    const chew = Math.abs(Math.sin((u * 5.5 + 0.15) * Math.PI));
    mouthOpen = type === "eat" ? 0.12 + 0.55 * chew : 0.08 + 0.3 * chew;
  } else if (type === "wave") {
    handPose = "open";
    wavePhase = u;
  } else if (type === "point") {
    handPose = "point";
  } else if (type === "handshake" || type === "give") {
    handPose = "open";
    reachTo = action.target || "chest";
  } else if (type === "punch" || type === "kick" || type === "block") {
    handPose = "fist";
  } else if (type === "push") {
    handPose = "open";
  } else if (type === "talkGesture") {
    handPose = "open";
    wavePhase = u;
  }

  const gait = type === "run" ? "run" : type === "walk" ? "walk" : undefined;
  const gaitPhase = gait ? u * (gait === "run" ? 2.1 : 1.0) : undefined;
  return {
    action: type,
    pose,
    gait,
    gaitPhase,
    weight: chosen.weight,
    hand,
    handPose,
    reachTo,
    targetActor: action.targetActor,
    targetAnchor: action.targetAnchor || (type === "handshake" ? "handR" : "chest"),
    expression: action.expression,
    mouthOpen,
    wavePhase,
    heldProps,
    ...supportTiming,
  };
}

/** Named, deterministic wardrobe presets for supporting actors. */
export const CHARACTER_WARDROBE_PRESETS = Object.freeze({
  casual: Object.freeze({ top: "tee", topColor: "#3E83B9", accent: "#F0C75E", bottom: "pants", bottomColor: "#35495E", shoes: "#E6E6E6" }),
  sporty: Object.freeze({ top: "hoodie", topColor: "#D45A42", accent: "#F4C95D", bottom: "shorts", bottomColor: "#334C72", shoes: "#F3F3F3", hat: "headband", hatColor: "#F3F3F3" }),
  formal: Object.freeze({ top: "suit", topColor: "#26364A", accent: "#D5B56A", bottom: "pants", bottomColor: "#26364A", shoes: "#202020" }),
  work: Object.freeze({ top: "jacket", topColor: "#3B596B", accent: "#E1A84B", bottom: "pants", bottomColor: "#414B55", shoes: "#292929", backpack: "#6D756D" }),
  winter: Object.freeze({ top: "coat", topColor: "#536C8C", accent: "#D7E0E8", bottom: "pants", bottomColor: "#343A46", shoes: "#353535", hat: "beanie", hatColor: "#A94F46" }),
  rain: Object.freeze({ top: "coat", topColor: "#4F7188", accent: "#B8D4DB", bottom: "pants", bottomColor: "#3D4750", shoes: "#292F35", hat: "none" }),
  medical: Object.freeze({ top: "coat", topColor: "#E8EDF1", accent: "#65A9B5", bottom: "pants", bottomColor: "#C7D7DF", shoes: "#E7E7E7", mask: "#9BD3D8" }),
  chef: Object.freeze({ top: "jacket", topColor: "#F0F0EA", accent: "#B64E43", bottom: "pants", bottomColor: "#343A40", shoes: "#252525", hat: "beanie", hatColor: "#F0F0EA" }),
});

const WARDROBE_PRESET_NAMES = Object.freeze(Object.keys(CHARACTER_WARDROBE_PRESETS));

/** Supporting-cast outfits are explicit; the canonical hero outfit cannot be overridden here. */
export function resolveCharacterOutfit(cast, actorId, wardrobe, wardrobePreset) {
  if (actorId === "hero") return cast;
  const preset = WARDROBE_PRESET_NAMES.includes(wardrobePreset)
    ? CHARACTER_WARDROBE_PRESETS[wardrobePreset]
    : {};
  if ((!wardrobe || typeof wardrobe !== "object") && !Object.keys(preset).length) return cast;
  return { ...cast, ...preset, ...(wardrobe && typeof wardrobe === "object" ? wardrobe : {}) };
}
