import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { fitLabel, type LabelFit } from '@/services/labelFit';

interface LabelFitElements {
  /** Countdown block (width of the label line). */
  main: Ref<HTMLElement | undefined>;
  /** Landscape row with the label and the Hebrew date. */
  caption: Ref<HTMLElement | undefined>;
  label: Ref<HTMLElement | undefined>;
  value: Ref<HTMLElement | undefined>;
  hebrew: Ref<HTMLElement | undefined>;
  /** Hidden copy of the label text at 100px. */
  probe: Ref<HTMLElement | undefined>;
}

let canvas: CanvasRenderingContext2D | null | undefined;

/**
 * Bottom of the digits' ink (px, viewport). The glyphs sit in a line box larger than the ink; the space under
 * the ink is empty, so the label may use it. Same baseline math as the browser: half-leading + font ascent.
 */
function inkBottom(value: HTMLElement, text: string): number {
  const box = value.getBoundingClientRect();
  canvas ??= document.createElement('canvas').getContext('2d');
  if (!canvas) return box.bottom;
  const style = getComputedStyle(value);
  canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const m = canvas.measureText(text);
  const lineHeight = parseFloat(style.lineHeight);
  if (!Number.isFinite(lineHeight) || !m.fontBoundingBoxAscent) return box.bottom;
  const baseline = box.top + (lineHeight - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  return Math.min(box.bottom, baseline + Math.max(0, m.actualBoundingBoxDescent));
}

/**
 * Measures the screen and gives the label size (see services/labelFit.ts).
 * Runs only on resize, orientation change, font load and label or digits shape change: never on every tick.
 */
export function useLabelFit(el: LabelFitElements, deps: { text: Ref<string>; digits: Ref<string> }) {
  const fit = ref<LabelFit>();
  const landscape = window.matchMedia('(orientation: landscape)');

  function measure() {
    const main = el.main.value;
    const label = el.label.value;
    const value = el.value.value;
    const probe = el.probe.value;
    if (!main || !label || !value || !probe) return;
    const isLandscape = landscape.matches;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // Same as the base CSS of .countdown__label.
    const baseFont = isLandscape
      ? rem
      : Math.min(1.8 * rem, Math.max(rem, Math.min(0.045 * window.innerWidth, 0.05 * window.innerHeight)));
    const baseMargin = isLandscape ? 0 : 0.5 * rem;
    // Where the label box started before it grew: its top now plus the current rise.
    const oldTop = label.getBoundingClientRect().top + (fit.value?.rise ?? 0) - baseMargin;
    const digitsBottom = inkBottom(value, deps.digits.value);
    let availableWidth = main.getBoundingClientRect().width;
    const hebrew = el.hebrew.value;
    const caption = el.caption.value;
    if (isLandscape && hebrew && caption) {
      availableWidth -= hebrew.getBoundingClientRect().width + (parseFloat(getComputedStyle(caption).columnGap) || 0);
    }
    const next = fitLabel({
      baseFont,
      baseMargin,
      textRatio: probe.getBoundingClientRect().width / 100,
      availableWidth,
      digitsFont: parseFloat(getComputedStyle(value).fontSize) || 0,
      spaceBelowDigits: oldTop - digitsBottom
    });
    if (next.font !== fit.value?.font || next.box !== fit.value?.box || next.rise !== fit.value?.rise) fit.value = next;
  }

  // Coalesce to one measure per frame; this also avoids ResizeObserver loop warnings.
  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  };

  let observer: ResizeObserver | undefined;
  onMounted(() => {
    observer = new ResizeObserver(schedule);
    [el.main.value, el.value.value].forEach((node) => node && observer?.observe(node));
    landscape.addEventListener('change', schedule);
    void document.fonts?.ready.then(schedule);
    measure();
  });
  onBeforeUnmount(() => {
    observer?.disconnect();
    landscape.removeEventListener('change', schedule);
    cancelAnimationFrame(frame);
  });
  watch([deps.text, deps.digits], schedule, { flush: 'post' });

  return fit;
}
