import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { ApiKeyCreateForm } from "@/components/molecules/api-key-create-form";
import type { CreatedApiKey } from "@/lib/api/api-keys";
import type { MemberRole } from "@/lib/api/members";

/** Organism: creates an API key, then shows its secret once with a copy button. */
export function ApiKeyDialog({
  open,
  onOpenChange,
  onCreate,
  onCopyFailed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Resolves to the new key, or to a message when it is refused. */
  onCreate: (name: string, role: MemberRole) => Promise<CreatedApiKey | string>;
  onCopyFailed: (message: string) => void;
}) {
  const [created, setCreated] = useState<CreatedApiKey>();
  const [copied, setCopied] = useState(false);

  async function copySecret(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
      onCopyFailed("Could not copy. Select the key and copy it yourself.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        setCreated(undefined);
        setCopied(false);
      }}
    >
      {created ? (
        <DialogContent
          title="Copy your new key"
          description="It is shown only once. Apps send it in the X-Api-Key header."
        >
          <div className="flex animate-fade-in flex-col gap-1.5">
            <Label htmlFor="api-key-secret">{created.name}</Label>
            <div className="flex gap-2">
              <Input
                id="api-key-secret"
                readOnly
                value={created.key}
                className="font-mono"
                onFocus={(e) => e.currentTarget.select()}
              />
              <Button
                size="lg"
                variant="outline"
                onClick={() => void copySecret(created.key)}
              >
                {copied ? (
                  <Check aria-hidden="true" className="animate-pop-in" />
                ) : (
                  <Copy aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p role="status" className="text-sm text-muted-foreground">
              {copied ? "Key copied to the clipboard." : ""}
            </p>
          </div>
          <Button size="lg" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogContent>
      ) : (
        <DialogContent title="Create an API key">
          <ApiKeyCreateForm
            onSubmit={async (name, role) => {
              const result = await onCreate(name, role);
              if (typeof result === "string") return result;
              setCreated(result);
              return undefined;
            }}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}
