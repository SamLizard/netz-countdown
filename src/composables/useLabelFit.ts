import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { BASE_LINE_HEIGHT, fitLabel, gapBelowDigits, type LabelFit } from '@/services/labelFit';

interface LabelFitElements {
  /** Countdown block (width of the label line). */
  main: Ref<HTMLElement | undefined>;
  /** Landscape cell of the digits. */
  stage: Ref<HTMLElement | undefined>;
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
 * Depth of the digits' ink below the top of their line box (px). The glyphs sit in a line box larger than the
 * ink; the space under the ink is empty, so the label may use it. Same math as the browser: half-leading + ascent.
 */
function inkDepth(value: HTMLElement, text: string): number {
  const height = value.getBoundingClientRect().height;
  canvas ??= document.createElement('canvas').getContext('2d');
  if (!canvas) return height;
  const style = getComputedStyle(value);
  canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const m = canvas.measureText(text);
  const lineHeight = parseFloat(style.lineHeight);
  if (!Number.isFinite(lineHeight) || !m.fontBoundingBoxAscent) return height;
  const baseline = (lineHeight - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  return baseline + Math.max(0, m.actualBoundingBoxDescent);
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
    const digitsFont = parseFloat(getComputedStyle(value).fontSize) || 0;
    const gap = gapBelowDigits(digitsFont);
    const valueBox = value.getBoundingClientRect();
    const depth = inkDepth(value, deps.digits.value);
    let freeInPlace: number;
    let stageSpare = 0;
    const stage = el.stage.value;
    const caption = el.caption.value;
    if (isLandscape && stage && caption) {
      // Everything is computed for the layout before the label grew, so the result does not feed back.
      const mainHeight = main.getBoundingClientRect().height;
      const stageHeight = stage.getBoundingClientRect().height;
      const captionHeight = caption.getBoundingClientRect().height;
      const others = mainHeight - stageHeight - captionHeight;
      const baseCaption = Math.max(baseFont * BASE_LINE_HEIGHT, el.hebrew.value?.getBoundingClientRect().height ?? 0);
      const baseStage = mainHeight - others - baseCaption;
      stageSpare = Math.max(0, baseStage - valueBox.height);
      freeInPlace = stageSpare / 2 + valueBox.height - depth - gap;
    } else {
      const baseMargin = 0.5 * rem;
      // Where the label box started before it grew: its top now plus the current rise.
      const oldTop = label.getBoundingClientRect().top + (fit.value?.rise ?? 0) - baseMargin;
      const inkBottom = valueBox.top + Math.min(valueBox.height, depth);
      freeInPlace = Math.max(0, oldTop - inkBottom) + baseMargin - gap;
    }
    let availableWidth = main.getBoundingClientRect().width;
    const hebrew = el.hebrew.value;
    if (isLandscape && hebrew && caption) {
      availableWidth -= hebrew.getBoundingClientRect().width + (parseFloat(getComputedStyle(caption).columnGap) || 0);
    }
    const next = fitLabel({
      baseFont,
      textRatio: probe.getBoundingClientRect().width / 100,
      availableWidth,
      digitsFont,
      freeInPlace,
      stageSpare
    });
    const same = fit.value && (['font', 'box', 'rise', 'shrink'] as const).every((k) => fit.value?.[k] === next[k]);
    if (!same) fit.value = next;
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
    [el.main.value, el.value.value, el.caption.value].forEach((node) => node && observer?.observe(node));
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
