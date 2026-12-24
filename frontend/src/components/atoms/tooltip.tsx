"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";

/**
 * A short text that appears on hover and keyboard focus of its single child. Use it to name
 * icon-only controls; the child still needs its own `aria-label`.
 */
function Tooltip({
  label,
  children,
}: {
  label: string;
  children: React.ReactElement<Record<string, unknown>>;
}) {
  return (
    <TooltipPrimitive.Provider delay={300} closeDelay={0}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger render={children} />
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Positioner sideOffset={6} className="z-[70]">
            <TooltipPrimitive.Popup
              data-slot="tooltip"
              className="rounded-md bg-foreground px-2.5 py-1.5 text-sm font-medium text-background shadow-md origin-(--transform-origin) transition-[opacity,transform] duration-150 ease-(--motion-out) data-instant:duration-0 data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0"
            >
              {label}
            </TooltipPrimitive.Popup>
          </TooltipPrimitive.Positioner>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

export { Tooltip };
