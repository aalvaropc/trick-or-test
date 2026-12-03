import { useMemo } from "react";
import { useRun } from "../app/run-context.js";
import { ScreenFrame } from "../app/ScreenFrame.js";
import { GridBlock, ReadingBlock, SpeciesBlock, StatesBlock } from "./bestiary/BestiaryBlocks.js";
import { BESTIARY_LEDE, BESTIARY_TITLE } from "./bestiary/bestiary-text.js";
import { buildBestiaryView } from "./bestiary/bestiary-view.js";

/**
 * The Bestiary (Requirement 56): how to read a creature, with or without an open Run. The content
 * is built by one pure function of the Run and its origin; the Run content is absent without one.
 */
export function Bestiary() {
  const { run, origin } = useRun();
  const view = useMemo(() => buildBestiaryView(run, origin), [run, origin]);
  return (
    <ScreenFrame
      screen="bestiary"
      title={BESTIARY_TITLE}
      intro={<p className="bestiary__lede">{BESTIARY_LEDE}</p>}
    >
      <ReadingBlock view={view.reading} />
      <SpeciesBlock groups={view.groups} />
      <StatesBlock states={view.states} />
      <GridBlock rows={view.grid} />
    </ScreenFrame>
  );
}
