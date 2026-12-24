"use client";

import { Menu } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";

/** Molecule: a Menu button for narrow screens that opens the navigation in a side panel. */
export function NavMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu aria-hidden="true" />
        Menu
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Menu" placement="side">
          <div
            className="flex flex-1 flex-col justify-between gap-6"
            // Following a link closes the menu, also when it leads to the page already open.
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("a")) setOpen(false);
            }}
          >
            {children}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
