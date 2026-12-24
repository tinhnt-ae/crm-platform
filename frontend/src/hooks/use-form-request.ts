import { useState } from "react";

/** Runs the request of a form: whether it is on its way and the message when it was refused. */
export function useFormRequest() {
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  /** `action` resolves to an error message to show, or undefined on success. */
  async function run(action: () => Promise<string | undefined>) {
    setFormError(undefined);
    setPending(true);
    try {
      setFormError(await action());
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return { formError, pending, run };
}
