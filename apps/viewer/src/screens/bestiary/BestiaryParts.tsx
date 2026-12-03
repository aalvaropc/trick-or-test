import type { ReactNode } from "react";
import { Creature } from "../../bestiary/Creature.js";
import { STATE_LABEL, StateShape } from "../../bestiary/CreatureLink.js";
import type { CreaturePlace } from "../../bestiary/creature-sizes.js";
import type { CreatureState } from "../../bestiary/state.js";
import type { GlyphPart } from "./bestiary-text.js";
import type { BestiaryDrawing } from "./bestiary-view.js";

/** One drawing of the screen, at a place of `CREATURE_SIZES`. */
export function Drawing({ drawing, place }: { drawing: BestiaryDrawing; place: CreaturePlace }) {
  return (
    <Creature
      species={drawing.species}
      seed={drawing.seed}
      state={drawing.state}
      mutant={drawing.mutant}
      place={place}
      glyph={drawing.glyph}
    />
  );
}

/** The double frame of the Autopsy plate (61.4). */
export function Plate({ large, children }: { large?: boolean; children: ReactNode }) {
  return (
    <div className={large === true ? "bestiary__plate bestiary__plate--large" : "bestiary__plate"}>
      <div className="bestiary__plate-in">{children}</div>
    </div>
  );
}

/** The State label: the shape of `StateShape` and the word of `STATE_LABEL`, never colour alone (61.15). */
export function StateLabel({ state }: { state: CreatureState }) {
  return (
    <span className="bestiary__state" data-state={state}>
      <StateShape state={state} />
      <span>{STATE_LABEL[state]}</span>
    </span>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return <code className="bestiary__chip">{children}</code>;
}

/** A Glyph rule, with each code part in its own `code` element (59.5). */
export function GlyphRule({ parts }: { parts: readonly GlyphPart[] }) {
  const seen = new Map<string, number>();
  return parts.map((part) => {
    const base = "code" in part ? `code:${part.code}` : `text:${part.text}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const key = `${base}#${n}`;
    return "code" in part ? <code key={key}>{part.code}</code> : <span key={key}>{part.text}</span>;
  });
}
