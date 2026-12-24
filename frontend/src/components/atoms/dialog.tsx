"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { cn } from "cn";

/** A modal dialog: focus is trapped, Escape closes it and the page behind is inert. */
function Dialog(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root {...props} />;
}

const PLACEMENT = {
  center: {
    backdrop: "bg-foreground/30 dark:bg-background/70",
    popup:
      "top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 gap-6 rounded-2xl p-6 ring-1 ring-foreground/10 ease-(--motion-out) data-ending-style:scale-[0.97] data-starting-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:opacity-0 sm:p-8",
  },
  side: {
    backdrop: "bg-foreground/10 dark:bg-background/50",
    popup:
      "inset-y-0 right-0 w-full max-w-md gap-5 p-5 duration-250 ease-(--motion-panel) data-ending-style:translate-x-full data-ending-style:duration-200 data-starting-style:translate-x-full motion-reduce:data-ending-style:translate-x-0 motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:translate-x-0 motion-reduce:data-starting-style:opacity-0 max-md:max-w-none md:border-l",
  },
};

function DialogContent({
  className,
  placement = "center",
  title,
  description,
  children,
  ...props
}: DialogPrimitive.Popup.Props & {
  /** `side` slides in from the right and leaves the list behind it readable: the detail of one record. */
  placement?: keyof typeof PLACEMENT;
  /** Visible heading; also the dialog's accessible name. */
  title: string;
  description?: string;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        className={cn(
          "fixed inset-0 z-50 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0",
          PLACEMENT[placement].backdrop,
        )}
      />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed z-50 flex flex-col overflow-y-auto overscroll-contain bg-card text-card-foreground shadow-lg outline-none transition-[opacity,transform,translate,scale] duration-200",
          PLACEMENT[placement].popup,
          className,
        )}
        {...props}
      >
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DialogPrimitive.Title className="text-xl leading-snug font-semibold tracking-tight">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description
                className={cn(
                  "text-muted-foreground",
                  placement === "side" ? "text-sm" : "text-base",
                )}
              >
                {description}
              </DialogPrimitive.Description>
            ) : null}
          </div>
          <DialogPrimitive.Close
            aria-label="Close"
            className="-mt-1.5 -mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-5" aria-hidden="true" />
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

export { Dialog, DialogContent };
