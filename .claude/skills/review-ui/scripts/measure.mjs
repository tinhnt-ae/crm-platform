/** Runs in the page: what is wrong that a picture does not show, or shows badly. */
export function measure() {
  const canvas = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  const rgba = (colour) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, below) =>
    [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3]));
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) =>
      v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const backdrop = (element) => {
    const layers = [];
    for (let e = element; e; e = e.parentElement)
      layers.unshift(rgba(getComputedStyle(e).backgroundColor));
    return layers.reduce((below, layer) => over(layer, below), [255, 255, 255]);
  };
  const say = (element) =>
    (element.getAttribute("aria-label") ?? element.textContent)
      .trim()
      .slice(0, 40);
  const seen = [...document.querySelectorAll("body *")].filter(
    (e) =>
      e.checkVisibility({ opacityProperty: true }) &&
      !e.closest("nextjs-portal, .sr-only, input[aria-hidden=true]"),
  );
  const found = {};
  const add = (key, text) => (found[key] ??= new Set()).add(text);

  const extra = document.documentElement.scrollWidth - innerWidth;
  if (extra > 0) add("page scrolls sideways", `${extra}px`);
  const broken = document.body.innerText.match(
    /\b(undefined|NaN|null|Invalid Date)\b|\[object/,
  );
  if (broken) add("broken text", broken[0]);
  for (const element of seen) {
    const text = [...element.childNodes].some(
      (node) => node.nodeType === 3 && node.data.trim(),
    );
    const off = element.closest(
      "[disabled], [aria-disabled=true], [aria-hidden=true]",
    );
    if (text && !off) {
      const below = backdrop(element);
      const [a, b] = [
        luminance(over(rgba(getComputedStyle(element).color), below)),
        luminance(below),
      ];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const { fontSize, fontWeight } = getComputedStyle(element);
      const large =
        parseFloat(fontSize) >= 24 ||
        (parseFloat(fontSize) >= 18.66 && fontWeight >= 700);
      if (ratio < (large ? 3 : 4.5))
        add("low contrast", `${say(element)} (${ratio.toFixed(1)})`);
    }
    if (
      element.matches(
        "button, a[href], input:not([type=hidden]), select, textarea, [role=button]",
      )
    ) {
      const named =
        element.getAttribute("aria-label") ||
        element.getAttribute("aria-labelledby") ||
        element.labels?.length ||
        (!element.matches("input, select, textarea") &&
          element.textContent.trim());
      if (!named) add("control without a name", element.outerHTML.slice(0, 90));
      const box = element.getBoundingClientRect();
      const inside = element.closest('[class*="overflow-x-auto"]');
      if (!inside && box.width && (box.right > innerWidth + 1 || box.left < -1))
        add("control off screen", say(element));
    }
    if (element.matches("[data-slot=avatar]")) {
      const { width, height } = element.getBoundingClientRect();
      if (Math.abs(width - height) > 1) add("squeezed avatar", say(element));
    }
  }
  return Object.entries(found).map(
    ([key, set]) => `${key}: ${[...set].slice(0, 6).join(" | ")}`,
  );
}
