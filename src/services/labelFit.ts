/**
 * Size of the "until …" label under the countdown digits.
 *
 * Rule: nothing else moves or shrinks. The label box keeps its old bottom edge and only grows upward, into
 * space that is already empty: its old top margin and the blank part under the digit glyphs (inside the
 * digits' line box, and in landscape the free part of the digits cell). Other elements keep their exact
 * position because the growth is cancelled by a negative top margin (`rise`).
 * The box does not depend on the label text, so changing step (or "tomorrow") never moves anything.
 * Inside the box the text is as large as fits on one line, at least the base size.
 */

/** Line height of the fitted label (glyphs fill the box; 1.1 keeps accents and descenders inside). */
export const LABEL_LINE_HEIGHT = 1.1;
/** Line height of the base label (Vuetify's body line height). */
export const BASE_LINE_HEIGHT = 1.5;
/** The label never exceeds this share of the digit size, so the number stays the main element. */
export const LABEL_TO_DIGITS = 0.5;
/** Keeps the fitted text slightly narrower than the line so rounding never wraps it. */
const WIDTH_SAFETY = 0.97;

export interface LabelFitInput {
  /** Label font size before this feature (px): the minimum. */
  baseFont: number;
  /** Old top margin of the label (px). */
  baseMargin: number;
  /** Width of the label text on one line divided by its font size. */
  textRatio: number;
  /** Width the label can use on its line (px). */
  availableWidth: number;
  digitsFont: number;
  /** Empty height between the bottom of the digit glyphs and the top of the old label margin (px). */
  spaceBelowDigits: number;
}

export interface LabelFit {
  /** Font size (px). */
  font: number;
  /** Height of the label box (px). */
  box: number;
  /** How far the box reaches above its old top (px); applied as a negative margin. */
  rise: number;
}

const floorHalf = (value: number) => Math.floor(value * 2) / 2;

/** Visual space kept between the digits and the label. */
export const gapBelowDigits = (digitsFont: number) => Math.max(4, digitsFont * 0.04);

export function fitLabel(input: LabelFitInput): LabelFit {
  const baseBox = input.baseFont * BASE_LINE_HEIGHT;
  const free = Math.max(0, input.spaceBelowDigits) + input.baseMargin - gapBelowDigits(input.digitsFont);
  const box = floorHalf(Math.max(baseBox, baseBox + free));
  const slot = Math.min(box / LABEL_LINE_HEIGHT, input.digitsFont * LABEL_TO_DIGITS);
  const widthFit = input.textRatio > 0 ? (input.availableWidth * WIDTH_SAFETY) / input.textRatio : slot;
  const font = floorHalf(Math.max(input.baseFont, Math.min(slot, widthFit)));
  return { font, box, rise: box - baseBox };
}
