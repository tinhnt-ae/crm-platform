import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Textarea } from "@/components/atoms/textarea";
import { validateTicketMessage } from "@/lib/validation";

/** Organism: the reply composer of a ticket. Keeps the typed text when sending fails. */
export function TicketReply({
  closed,
  error,
  onSend,
}: {
  /** A closed ticket takes no replies until it is reopened. */
  closed: boolean;
  /** Why the last reply was refused. */
  error?: string;
  /** Resolves to whether the reply was accepted. */
  onSend: (body: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string>();
  const [sending, setSending] = useState(false);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateTicketMessage(draft);
    setDraftError(problem);
    if (problem) return;
    setSending(true);
    const sent = await onSend(draft);
    setSending(false);
    if (sent) setDraft("");
  }

  return (
    <form
      onSubmit={(e) => void send(e)}
      noValidate
      aria-label="Reply"
      className="-mx-5 mt-auto -mb-5 flex flex-col gap-2 border-t bg-card px-5 pt-3 pb-4 md:sticky md:-bottom-5"
    >
      <Label htmlFor="ticket-reply">Reply</Label>
      <Textarea
        id="ticket-reply"
        className="min-h-18 md:text-sm"
        value={draft}
        disabled={closed}
        placeholder={closed ? "Reopen the ticket to reply" : "Write your reply"}
        aria-invalid={draftError ? true : undefined}
        aria-describedby={draftError ? "ticket-reply-error" : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          if (draftError && !validateTicketMessage(e.target.value))
            setDraftError(undefined);
        }}
      />
      {error ? (
        <p
          role="alert"
          className="animate-fade-in rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div aria-live="polite" className="min-h-5">
          {draftError ? (
            <p
              id="ticket-reply-error"
              className="animate-fade-in text-sm text-destructive"
            >
              {draftError}
            </p>
          ) : null}
        </div>
        <Button type="submit" size="md" loading={sending} disabled={closed}>
          Send reply
        </Button>
      </div>
    </form>
  );
}
