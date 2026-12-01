import type { ReactNode } from "react";
import { CreatureLink } from "../../bestiary/CreatureLink.js";
import { computeCoverageView, type SealEntry } from "../../bestiary/coverage.js";
import { CREATURE_SIZES } from "../../bestiary/creature-sizes.js";
import type { RunModel } from "../../loader/run-model.js";
import { CriterionText } from "../../text/InlineCode.js";

const COLOUR = {
  closed: "var(--verdigris)",
  cracked: "var(--ember)",
  empty: "var(--mist)",
  skipped: "var(--mist)",
  unrecognised: "var(--amber)",
} as const;

type Kind = keyof typeof COLOUR;

/** Each seal has its own shape, so status never rests on colour alone. */
export function SealDrawing({ kind }: { kind: Kind }) {
  const common = { stroke: COLOUR[kind], strokeWidth: 3, fill: "none" };
  const ring = { ...common, strokeWidth: 5 };
  let shape: ReactNode;
  switch (kind) {
    case "closed":
      shape = <circle cx="32" cy="32" r="27" fill={COLOUR.closed} />;
      break;
    case "cracked":
      shape = (
        <>
          <circle cx="32" cy="32" r="27" {...ring} />
          <path
            d="M35.6 5 L24.8 24.8 L39.2 35.6 L26.6 59"
            {...ring}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
      break;
    case "empty":
      shape = <circle cx="32" cy="32" r="27" {...ring} strokeDasharray="9 6.42" />;
      break;
    case "skipped":
      shape = (
        <>
          <circle cx="32" cy="32" r="27" {...ring} />
          <path d="M18 32 L46 32" {...common} strokeWidth={6} strokeLinecap="round" />
        </>
      );
      break;
    case "unrecognised":
      shape = (
        <path d="M32 6 L58 32 L32 58 L6 32 Z M32 22 V36 M32 42 V46" {...common} strokeWidth={3} />
      );
      break;
  }
  return (
    <svg
      className="seal__drawing"
      viewBox="0 0 64 64"
      width={CREATURE_SIZES.sealDrawing}
      height={CREATURE_SIZES.sealDrawing}
      aria-hidden="true"
      focusable="false"
    >
      {shape}
    </svg>
  );
}

function SealBody({ entry }: { entry: SealEntry }) {
  switch (entry.status) {
    case "guarded":
      return <p className="seal__label">guarded</p>;
    case "unguarded":
      return (
        <>
          <p className="seal__label">unguarded</p>
          <ul className="seal__survivors">
            {entry.survivors.map((m) => (
              <li key={m.id}>
                <CreatureLink
                  mutantId={m.id}
                  species={m.species}
                  state="survivor"
                  mutant={m}
                  place="sealCreature"
                />
              </li>
            ))}
          </ul>
        </>
      );
    case "unattacked":
      return <p className="seal__label">no mutant bred</p>;
    case "skipped":
      return (
        <>
          <p className="seal__label">skipped</p>
          <p className="seal__reason">
            <CriterionText text={entry.reason} />
          </p>
        </>
      );
    case "unrecognised":
      return (
        <>
          <p className="seal__label">unrecognised status</p>
          <p className="seal__reason">{entry.rawStatus}</p>
        </>
      );
  }
}

const KIND: Record<SealEntry["status"], { data: string; kind: Kind }> = {
  guarded: { data: "closed", kind: "closed" },
  unguarded: { data: "cracked", kind: "cracked" },
  unattacked: { data: "empty", kind: "empty" },
  skipped: { data: "skipped", kind: "skipped" },
  unrecognised: { data: "unrecognised", kind: "unrecognised" },
};

/** One seal per coverage list entry (6.2 to 6.7, 6.16). */
export function SealGrid({ model }: { model: RunModel }) {
  const entries = computeCoverageView(model);
  return (
    <ul className="seal-grid grid">
      {entries.map((entry, index) => {
        const { data, kind } = KIND[entry.status];
        return (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: coverage ids may repeat; position is stable
            key={`${entry.criterion}-${index}`}
            className="seal"
            data-testid={`seal-${entry.criterion}`}
            data-seal={data}
          >
            <SealDrawing kind={kind} />
            <div className="seal__body">
              <h3 className="seal__criterion">{entry.criterion}</h3>
              {entry.text === undefined ? null : (
                <p className="seal__text">
                  <CriterionText text={entry.text} />
                </p>
              )}
              <SealBody entry={entry} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
