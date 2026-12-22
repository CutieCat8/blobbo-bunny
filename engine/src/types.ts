export type V3 = [number, number, number];
export type Mood = "neutral" | "happy" | "sad" | "angry" | "shock" | "smug" | "worried" | "sleepy" | "love";
export type Do = { act: string; at: number; dur?: number; to?: number[]; by?: number; mood?: Mood; k?: number; height?: number };
export type Cast = {
  id: string; style?: "soft" | "flat" | "block"; body?: string; pants?: string; skin?: string; hair?: string; accent?: string;
  hat?: "none" | "cap" | "helmet" | "bun" | "tuft" | "crown" | "farmer" | "band" | "antenna"; size?: number; head?: "round" | "square" | "pear"; glasses?: boolean; mustache?: boolean;
};
export type Actor = { id: string; at?: number[]; face?: number; mood?: Mood; scale?: number; do: Do[]; hold?: string };
export type Part = { geo: "box" | "ball" | "cylinder" | "cone" | "torus"; size: number[]; at?: V3; turn?: V3; color: string; glow?: boolean };
export type Prop = { id?: string; kind: string; at?: number[]; face?: number; scale?: number; color?: string; text?: string; src?: string; parts?: Part[]; do: Do[]; w?: number; h?: number };
export type CamKey = { at: number; shot?: string; on?: string | V3; angle?: number; move?: string; amount?: number; glide?: number; roll?: number; dist?: number; height?: number; blur?: number };
export type Fx = { kind: string; at: number; dur?: number; on?: string | V3; size?: number; color?: string };
export type Scene = {
  id: string; a: number; b: number; set?: string; time?: "day" | "sunset" | "night"; color?: string; background?: string; transition?: "cut" | "fade" | "flash";
  actors: Actor[]; props: Prop[]; camera: CamKey[]; fx: Fx[]; talk: { who: string; a: number; b: number }[];
};
export type Cap = { a: number; b: number; who: string; w: { w: string; a: number; b: number }[] };
export type Timeline = {
  fps: number; w: number; h: number; dur: number; title: string; cast: Cast[]; scenes: Scene[]; caps: Cap[];
  look: { style?: "soft" | "ink"; ink?: boolean; ao?: boolean; blur?: boolean; quality?: "draft" | "final" };
  captions: { show?: boolean; y?: number; size?: number; color?: string; accent?: string };
  mouths: Record<string, { f: number; o: string; s: string }[]>;
};
