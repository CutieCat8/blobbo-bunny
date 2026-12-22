import React from "react";
import { Composition, registerRoot, staticFile } from "remotion";
import { Film } from "./Film";
import type { Timeline } from "./types";

registerRoot(() => (
  <Composition id="Film" component={Film} width={1080} height={1920} fps={30} durationInFrames={30}
    defaultProps={{ tl: null as Timeline | null, fast: false, sub: 1 }}
    calculateMetadata={async ({ props }) => {
      const tl: Timeline = await (await fetch(staticFile("timeline.json"))).json();
      if (props.fast) tl.look = { ...tl.look, quality: "draft" };
      const n = props.sub ?? 1; return { props: { tl, fast: props.fast, sub: n }, width: tl.w, height: tl.h, fps: tl.fps * n, durationInFrames: Math.max(1, Math.round(tl.dur * tl.fps)) * n };
    }} />
));
