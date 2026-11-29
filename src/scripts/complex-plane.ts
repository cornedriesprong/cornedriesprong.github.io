import "../styles/complex-plane.css";

const RANGE = 1;
const GRID_DIVISIONS = 4;
const SIZE = 400;
const CENTER = SIZE / 2;
const UNIT = (SIZE - 80) / (2 * RANGE);
const ARC_RADIUS = 24;

const toX = (re: number) => CENTER + re * UNIT;
const toY = (im: number) => CENTER - im * UNIT;

// Adding 0 turns -0 into 0, so the readout never shows "-0.00".
const snap = (value: number) =>
  Math.round(Math.min(RANGE, Math.max(-RANGE, value)) * 100) / 100 + 0;

function gridMarkup() {
  let markup = "";
  for (let k = -GRID_DIVISIONS; k <= GRID_DIVISIONS; k++) {
    if (k === 0) continue;
    const n = (k / GRID_DIVISIONS) * RANGE;
    markup += `<line class="cp-grid" x1="${toX(n)}" y1="${toY(-RANGE)}" x2="${toX(n)}" y2="${toY(RANGE)}" />`;
    markup += `<line class="cp-grid" x1="${toX(-RANGE)}" y1="${toY(n)}" x2="${toX(RANGE)}" y2="${toY(n)}" />`;
    if (k % 2 !== 0) continue;
    markup += `<text class="cp-tick" x="${toX(n)}" y="${CENTER + 16}" text-anchor="middle">${n}</text>`;
    markup += `<text class="cp-tick" x="${CENTER - 7}" y="${toY(n) + 4}" text-anchor="end">${n}i</text>`;
  }
  return markup;
}

function sliderMarkup(part: "re" | "im", label: string) {
  return `
    <label class="cp-control">
      <span>${label}</span>
      <input data-range="${part}" type="range" min="${-RANGE}" max="${RANGE}" step="0.01" />
      <input data-number="${part}" type="number" min="${-RANGE}" max="${RANGE}" step="0.01" aria-label="${label} value" />
    </label>`;
}

function mount(root: HTMLElement) {
  let re = 0.6;
  let im = 0.5;

  root.classList.add("complex-plane");
  root.innerHTML = `
    <svg viewBox="0 0 ${SIZE} ${SIZE}" role="img">
      ${gridMarkup()}
      <circle class="cp-unit" cx="${CENTER}" cy="${CENTER}" r="${UNIT}" />
      <line class="cp-axis" x1="${toX(-RANGE)}" y1="${CENTER}" x2="${toX(RANGE)}" y2="${CENTER}" />
      <line class="cp-axis" x1="${CENTER}" y1="${toY(-RANGE)}" x2="${CENTER}" y2="${toY(RANGE)}" />
      <text class="cp-axis-label" x="${toX(RANGE) + 8}" y="${CENTER + 4}">Re</text>
      <text class="cp-axis-label" x="${CENTER}" y="${toY(RANGE) - 10}" text-anchor="middle">Im</text>
      <path class="cp-arc" />
      <line class="cp-projection" data-line="re" />
      <line class="cp-projection" data-line="im" />
      <line class="cp-vector" />
      <circle class="cp-handle-target" r="20" />
      <circle class="cp-handle" r="7" />
    </svg>
    <div class="cp-panel">
      <output class="cp-value"></output>
      ${sliderMarkup("re", "real (a)")}
      ${sliderMarkup("im", "imaginary (b)")}
      <dl>
        <div><dt>magnitude r</dt><dd data-out="r"></dd></div>
        <div><dt>angle θ</dt><dd data-out="theta"></dd></div>
      </dl>
    </div>`;

  const svg = root.querySelector("svg")!;
  const get = <T extends Element>(selector: string) =>
    root.querySelector<T>(selector)!;

  const inputs = {
    re: {
      range: get<HTMLInputElement>('[data-range="re"]'),
      number: get<HTMLInputElement>('[data-number="re"]'),
    },
    im: {
      range: get<HTMLInputElement>('[data-range="im"]'),
      number: get<HTMLInputElement>('[data-number="im"]'),
    },
  };

  const setLine = (
    el: Element,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    el.setAttribute("x1", String(x1));
    el.setAttribute("y1", String(y1));
    el.setAttribute("x2", String(x2));
    el.setAttribute("y2", String(y2));
  };

  // `typing` is the number field being edited, left alone so that
  // intermediate text such as "-" or "1." isn't overwritten.
  function render(typing?: HTMLInputElement) {
    const x = toX(re);
    const y = toY(im);
    const r = Math.hypot(re, im);
    const theta = Math.atan2(im, re);
    const isZero = r === 0;

    setLine(get(".cp-vector"), CENTER, CENTER, x, y);
    setLine(get('[data-line="re"]'), x, y, x, CENTER);
    setLine(get('[data-line="im"]'), x, y, CENTER, y);
    for (const handle of root.querySelectorAll(
      ".cp-handle, .cp-handle-target"
    )) {
      handle.setAttribute("cx", String(x));
      handle.setAttribute("cy", String(y));
    }

    // Screen y points down, so a positive angle sweeps counter-clockwise.
    const arcX = CENTER + ARC_RADIUS * Math.cos(theta);
    const arcY = CENTER - ARC_RADIUS * Math.sin(theta);
    get(".cp-arc").setAttribute(
      "d",
      isZero || theta === 0
        ? ""
        : `M ${CENTER + ARC_RADIUS} ${CENTER} A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 ${theta > 0 ? 0 : 1} ${arcX} ${arcY}`
    );

    for (const part of ["re", "im"] as const) {
      const value = part === "re" ? re : im;
      inputs[part].range.value = String(value);
      if (inputs[part].number !== typing) {
        inputs[part].number.value = value.toFixed(2);
      }
    }

    const sign = im < 0 ? "−" : "+";
    const formula = `z = ${re.toFixed(2).replace("-", "−")} ${sign} ${Math.abs(im).toFixed(2)}i`;
    const angle = isZero
      ? "undefined"
      : `${theta.toFixed(2).replace("-", "−")} rad (${((theta * 180) / Math.PI).toFixed(1).replace("-", "−")}°)`;

    get(".cp-value").textContent = formula;
    get('[data-out="r"]').textContent = r.toFixed(2);
    get('[data-out="theta"]').textContent = angle;
    svg.setAttribute(
      "aria-label",
      `Complex plane showing ${formula}, magnitude ${r.toFixed(2)}, angle ${angle}`
    );
  }

  for (const part of ["re", "im"] as const) {
    const assign = (value: number) => {
      if (part === "re") re = snap(value);
      else im = snap(value);
    };
    const { range, number } = inputs[part];

    range.addEventListener("input", () => {
      assign(range.valueAsNumber);
      render();
    });
    number.addEventListener("input", () => {
      if (Number.isNaN(number.valueAsNumber)) return;
      assign(number.valueAsNumber);
      render(number);
    });
    // Tidy the field (clamped, one decimal) once editing is finished.
    number.addEventListener("change", () => render());
  }

  function dragTo(event: PointerEvent) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse()
    );
    re = snap((point.x - CENTER) / UNIT);
    im = snap((CENTER - point.y) / UNIT);
    render();
  }

  svg.addEventListener("pointerdown", event => {
    svg.setPointerCapture(event.pointerId);
    dragTo(event);
  });
  svg.addEventListener("pointermove", event => {
    if (svg.hasPointerCapture(event.pointerId)) dragTo(event);
  });

  render();
}

document.querySelectorAll<HTMLElement>("[data-complex-plane]").forEach(mount);
