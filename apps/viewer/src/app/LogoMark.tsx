/** The side of the logo in the bar, in CSS pixels: the small cut is made for 16 to 32 px. */
export const LOGO_SIZE = 28;

/**
 * The small cut of the mark, The Survivor (`docs/brand/mark-small-dark.svg`), drawn before the
 * name in the bar (13.12). It is decoration: the name next to it is the text, so the drawing is
 * hidden from assistive technology and holds no `<title>`. The colours come from the tokens, by
 * the classes of `layout.css`.
 */
export function LogoMark() {
  return (
    <svg
      className="page__logo"
      viewBox="16 16 224 224"
      width={LOGO_SIZE}
      height={LOGO_SIZE}
      aria-hidden="true"
      focusable="false"
    >
      <path className="page__logo-line" d="M24 172 H232 V188 H24 Z" />
      <path
        className="page__logo-dome"
        d="M40 172 C40 96 84 68 128 68 C172 68 216 96 216 172 Z M71.17 118 H124.83 A28 28 0 1 1 71.17 118 Z M131.17 118 H184.83 A28 28 0 1 1 131.17 118 Z"
      />
    </svg>
  );
}
