export type V3 = [number, number, number];
export type Mood = "neutral" | "happy" | "sad" | "angry" | "shock" | "smug" | "worried" | "sleepy" | "love";
export type Do = { act: string; what?: string; hand?: string; at: number; dur?: number; to?: number[]; by?: number; mood?: Mood; k?: number; height?: number };
export type Cast = {
  id: string; style?: "soft" | "flat" | "block" | "person"; outfit?: string; body?: string; pants?: string; skin?: string; hair?: string; accent?: string;
  species?: string; hat?: "none" | "cap" | "helmet" | "bun" | "tuft" | "crown" | "farmer" | "band" | "antenna" | "bob" | "long"; size?: number; head?: "round" | "square" | "pear"; glasses?: boolean; mustache?: boolean; finish?: string;
};
export type Actor = { id: string; at?: number[]; face?: number; mood?: Mood; scale?: number; do: Do[]; hold?: string; hands?: "both"; seat?: number };
export type Part = { geo: "box" | "ball" | "cylinder" | "cone" | "torus"; size: number[]; at?: V3; turn?: V3; color: string; glow?: boolean };
export type Prop = { id?: string; kind: string; at?: number[]; face?: number; scale?: number; color?: string; text?: string; src?: string; parts?: Part[]; do: Do[]; w?: number; h?: number; start?: number; rate?: number; loop?: boolean; body?: unknown; hang?: string; finish?: string };
export type CamKey = { at: number; shot?: string; on?: string | V3; angle?: number; move?: string; amount?: number; glide?: number; roll?: number; dist?: number; height?: number; blur?: number; ease?: "smooth" | "snap" | "whip" | "linear"; lens?: number; path?: number[][]; focus?: string | V3; with?: string; shift?: number; lift?: number };
export type Weather = { kind: string; amount?: number; wind?: number; size?: number; color?: string; at?: number; until?: number };
/** what the physics run wrote: one row of [x y z qx qy qz qw] per frame for every body */
export type Baked = { step: number; bodies: { prop?: number; piece?: { size: number[]; color: string; n: number }; rope?: number[]; from: number; gone?: number; p: number[] }[]; hits: { t: number; k: number; kind: string }[] };
export type Fx = { kind: string; at: number; dur?: number; on?: string | V3; size?: number; color?: string };
/** a change of light inside a scene. use = a mood name; from/high = where the light stands in degrees; haze 1 = normal, 3 = thick */
export type LightKey = { at: number; use?: string; glide?: number; power?: number; color?: string; from?: number; high?: number; haze?: number; hazeColor?: string };
export type Lamp = { kind?: "spot" | "point"; at: number[]; on?: string | V3; color?: string; power?: number; angle?: number; beam?: boolean; bulb?: boolean; flicker?: boolean; sweep?: number; at0?: number; off?: number };
export type Scene = {
  id: string; a: number; b: number; set?: string; time?: string; look?: string; light?: string | LightKey | LightKey[]; lamps?: Lamp[]; color?: string; background?: string; transition?: "cut" | "fade" | "flash";
  actors: Actor[]; props: Prop[]; camera: CamKey[]; fx: Fx[]; weather?: Weather[]; baked?: Baked; show?: Graphic[]; talk: { who: string; a: number; b: number }[];
};
export type Cap = { a: number; b: number; who: string; w: { w: string; a: number; b: number }[] };
export type Timeline = {
  fps: number; w: number; h: number; dur: number; title: string; cast: Cast[]; scenes: Scene[]; caps: Cap[];
  look: { style?: string; ink?: boolean; twos?: number; grade?: Record<string, number>; bloom?: number; ao?: boolean; blur?: boolean; quality?: "draft" | "final" };
  captions: { show?: boolean; y?: number; size?: number; color?: string; accent?: string; stroke?: string };
  videos?: Record<string, { n: number; fps: number }>; audit?: boolean;
  mouths: Record<string, { f: number; o: string; s: string }[]>;
};
/** 2D layer: titles, charts, code, maps ... see graphics.tsx */
export type Graphic = { kind: string; at: number; until: number; x?: number; y?: number; w?: number; size?: number; color?: string; bg?: string; text?: string; [k: string]: unknown };
