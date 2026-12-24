import { useEffect, useRef, useState } from "react";

type ContactChoice = { id: string; name: string };

/** The contacts of the customer chosen in a form; null when they could not be read. */
export function useCustomerContacts(
  customerId: string,
  loadContacts: (customerId: string) => Promise<ContactChoice[] | null>,
) {
  const [contacts, setContacts] = useState<ContactChoice[] | null>([]);
  const wanted = useRef(customerId);

  useEffect(() => {
    wanted.current = customerId;
    if (!customerId) return;
    let cancelled = false;
    void loadContacts(customerId).then((found) => {
      if (!cancelled && wanted.current === customerId) setContacts(found);
    });
    return () => {
      cancelled = true;
    };
  }, [customerId, loadContacts]);

  return {
    contacts: customerId ? contacts : [],
    /** Call it when the customer changes, so the old customer's contacts are not offered. */
    clearContacts: () => setContacts([]),
  };
}
