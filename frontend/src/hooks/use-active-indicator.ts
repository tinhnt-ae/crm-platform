import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Slides one indicator to the item marked `data-active` inside a positioned container, so a change of
 * selection reads as a move. The first placement, and one after being hidden, is instant.
 */
export function useActiveIndicator<
  Container extends HTMLElement,
  Indicator extends HTMLElement,
>(axis: "x" | "y") {
  const containerRef = useRef<Container>(null);
  const indicatorRef = useRef<Indicator>(null);
  const placed = useRef(false);

  function place() {
    const indicator = indicatorRef.current;
    const item =
      containerRef.current?.querySelector<HTMLElement>("[data-active]");
    if (!indicator) return;
    if (!item || item.offsetWidth === 0) {
      placed.current = false;
      indicator.style.opacity = "0";
      return;
    }
    if (!placed.current) indicator.style.transitionProperty = "none";
    if (axis === "y") {
      indicator.style.height = `${item.offsetHeight}px`;
      indicator.style.transform = `translateY(${item.offsetTop}px)`;
    } else {
      // The indicator is 1px wide, so its scale is its width.
      indicator.style.transform = `translateX(${item.offsetLeft}px) scaleX(${item.offsetWidth})`;
    }
    indicator.style.opacity = "1";
    if (!placed.current) {
      placed.current = true;
      // Commit the position before the transition is back, or it would slide in from the corner.
      void indicator.offsetWidth;
      indicator.style.transitionProperty = "";
    }
  }

  // After every render: a count that arrives late also moves the items.
  useLayoutEffect(place);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => place());
    observer.observe(container);
    return () => observer.disconnect();
    // `place` only reads refs and the constant axis.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { containerRef, indicatorRef };
}
