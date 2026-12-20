import type { Face, Outfit, Reach } from "../types";

export type CharacterActionName =
  | "walk" | "run" | "sit" | "stand" | "reach" | "pickup" | "hold"
  | "putDown" | "release" | "drink" | "eat" | "wave" | "point"
  | "handshake" | "give" | "receive" | "hug" | "push" | "punch"
  | "block" | "dodge" | "kick" | "talkGesture";

export type CharacterActionSpec = {
  t: number;
  type: CharacterActionName;
  duration?: number;
  hand?: "L" | "R" | "both";
  target?: Reach["to"];
  targetActor?: string;
  targetAnchor?: "head" | "headTop" | "chest" | "hips" | "handL" | "handR";
  prop?: string;
  pose?: string;
  expression?: string | Face;
  intensity?: number;
  blendIn?: number;
  blendOut?: number;
};

export type HeldProps = { L?: string; R?: string };

export type CharacterPerformanceSample = {
  action?: CharacterActionName;
  pose?: string;
  gait?: "walk" | "run";
  gaitPhase?: number;
  weight?: number;
  hand?: "L" | "R" | "both";
  handPose?: "fist" | "open" | "point";
  reachTo?: Reach["to"];
  targetActor?: string;
  targetAnchor?: "head" | "headTop" | "chest" | "hips" | "handL" | "handR";
  expression?: string | Face;
  mouthOpen?: number;
  wavePhase?: number;
  heldProps: HeldProps;
  supportEnterAt?: number;
  supportEnterDuration?: number;
  supportReleaseAt?: number;
  supportReleaseDuration?: number;
};

export type CharacterWardrobePreset = "casual" | "sporty" | "formal" | "work" | "winter" | "rain" | "medical" | "chef";

export const CHARACTER_ACTIONS: readonly CharacterActionName[];
export const CHARACTER_WARDROBE_PRESETS: Readonly<Record<CharacterWardrobePreset, Readonly<Partial<Outfit>>>>;
export function sampleCharacterPerformance(
  actions: CharacterActionSpec[] | undefined,
  t: number,
  baseHeld?: HeldProps,
): CharacterPerformanceSample;
export function resolveCharacterOutfit<T extends Outfit & { name?: string; height?: number; build?: number }>(
  cast: T,
  actorId: string,
  wardrobe?: Partial<Outfit>,
  wardrobePreset?: CharacterWardrobePreset,
): T;
