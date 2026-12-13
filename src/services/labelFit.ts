/**
 * Size of the "until …" label under the countdown digits.
 *
 * Rule: the digits never shrink, and nothing below the label moves. The label box keeps its old bottom edge
 * and grows upward, first into space that is already empty (its old top margin and the blank part under the
 * digit glyphs). The growth is cancelled by a negative top margin (`rise`), so the other elements stay put.
 *
 * Landscape only: when the digits are limited by the screen width, their cell has empty height above and
 * below them. The label may then also take part of that height (`shrink`): the cell gets shorter, the digits
 * keep their exact size and only slide up into the empty space above them.
 *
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
/** Height left unused in the digits cell, so rounding can never make the digits smaller. */
const STAGE_SAFETY_PX = 2;

export interface LabelFitInput {
  /** Label font size before this feature (px): the minimum. */
  baseFont: number;
  /** Width of the label text on one line divided by its font size. */
  textRatio: number;
  /** Width the label can use on its line (px). */
  availableWidth: number;
  digitsFont: number;
  /** Height the label can take without moving anything (px, may be negative). */
  freeInPlace: number;
  /** Landscape: empty height of the digits cell around the digits' line box (px); 0 in portrait. */
  stageSpare: number;
}

export interface LabelFit {
  /** Font size (px). */
  font: number;
  /** Height of the label box (px). */
  box: number;
  /** How far the box reaches above its old top (px); applied as a negative margin. Negative = pushed down. */
  rise: number;
  /** How much shorter the digits cell gets (px). */
  shrink: number;
}

const floorHalf = (value: number) => Math.floor(value * 2) / 2;

/** Visual space kept between the digits and the label. */
export const gapBelowDigits = (digitsFont: number) => Math.max(4, digitsFont * 0.04);

/**
 * Growth g of the label box. With `shrink` s the digits (centered in their cell) slide up by s / 2, so the
 * room under them is freeInPlace + s / 2. Using shrink only when needed: s = 2 (g − freeInPlace).
 */
export function fitLabel(input: LabelFitInput): LabelFit {
  const baseBox = input.baseFont * BASE_LINE_HEIGHT;
  const inPlace = Math.max(0, input.freeInPlace);
  const spare = Math.max(0, input.stageSpare - STAGE_SAFETY_PX);
  let growth = inPlace;
  if (spare > 0) {
    // Landscape: as far as the digits-size limit allows, using the empty cell height.
    const wanted = input.digitsFont * LABEL_TO_DIGITS * LABEL_LINE_HEIGHT - baseBox;
    growth = Math.max(inPlace, Math.min(inPlace + spare / 2, wanted));
  }
  growth = floorHalf(Math.max(0, growth));
  const shrink = Math.max(0, 2 * (growth - inPlace));
  const box = baseBox + growth;
  const slot = Math.min(box / LABEL_LINE_HEIGHT, input.digitsFont * LABEL_TO_DIGITS);
  const widthFit = input.textRatio > 0 ? (input.availableWidth * WIDTH_SAFETY) / input.textRatio : slot;
  const font = floorHalf(Math.max(input.baseFont, Math.min(slot, widthFit)));
  return { font, box, rise: growth - shrink, shrink };
}
