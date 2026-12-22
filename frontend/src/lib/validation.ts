export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 72;

export const validateEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? undefined
    : "Enter a valid email address";

export const validateNewPassword = (value: string) =>
  value.length < PASSWORD_MIN || value.length > PASSWORD_MAX
    ? `Password must be ${PASSWORD_MIN}-${PASSWORD_MAX} characters`
    : undefined;

export const validateRequired = (message: string) => (value: string) =>
  value ? undefined : message;

export const WORKSPACE_NAME_MAX = 100;

/** Mirrors the backend rule: trimmed, 1-100 characters. */
export const validateWorkspaceName = (value: string) => {
  const name = value.trim();
  if (!name) return "Enter a workspace name";
  if (name.length > WORKSPACE_NAME_MAX)
    return `Name must be at most ${WORKSPACE_NAME_MAX} characters`;
  return undefined;
};

export const CUSTOMER_NAME_MAX = 200;

/** Mirrors the backend rule: trimmed, 1-200 characters. */
export const validateCustomerName = (value: string) => {
  const name = value.trim();
  if (!name) return "Enter a customer name";
  if (name.length > CUSTOMER_NAME_MAX)
    return `Name must be at most ${CUSTOMER_NAME_MAX} characters`;
  return undefined;
};

/** Email is optional on a customer; when present it must look like an address. */
export const validateOptionalEmail = (value: string) =>
  value.trim() ? validateEmail(value) : undefined;

export const CONTACT_NAME_MAX = 200;

/** Mirrors the backend rule: trimmed, 1-200 characters. */
export const validateContactName = (value: string) => {
  const name = value.trim();
  if (!name) return "Enter a contact name";
  if (name.length > CONTACT_NAME_MAX)
    return `Name must be at most ${CONTACT_NAME_MAX} characters`;
  return undefined;
};

export const validateContactCustomer = (value: string) =>
  value ? undefined : "Choose a customer";

export const LEAD_NAME_MAX = 200;

/** Mirrors the backend rule: trimmed, 1-200 characters. */
export const validateLeadName = (value: string) => {
  const name = value.trim();
  if (!name) return "Enter a lead name";
  if (name.length > LEAD_NAME_MAX)
    return `Name must be at most ${LEAD_NAME_MAX} characters`;
  return undefined;
};

export const DEAL_TITLE_MAX = 200;
export const DEAL_AMOUNT_MAX = 999_999_999.99;

/** Mirrors the backend rule: trimmed, 1-200 characters. */
export const validateDealTitle = (value: string) => {
  const title = value.trim();
  if (!title) return "Enter a deal title";
  if (title.length > DEAL_TITLE_MAX)
    return `Title must be at most ${DEAL_TITLE_MAX} characters`;
  return undefined;
};

export const validateDealCustomer = (value: string) =>
  value ? undefined : "Choose a customer";

/** Optional; 0 to 999,999,999.99 with at most two decimals. */
export const validateDealAmount = (value: string) => {
  const text = value.trim();
  if (!text) return undefined;
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    return "Enter an amount of 0 or more with at most 2 decimals";
  if (Number(text) > DEAL_AMOUNT_MAX)
    return "Amount must be at most 999,999,999.99";
  return undefined;
};

export const ACTIVITY_TITLE_MAX = 200;
export const ACTIVITY_NOTES_MAX = 5000;

/** Mirrors the backend rule: trimmed, 1-200 characters. */
export const validateActivityTitle = (value: string) => {
  const title = value.trim();
  if (!title) return "Enter a title";
  if (title.length > ACTIVITY_TITLE_MAX)
    return `Title must be at most ${ACTIVITY_TITLE_MAX} characters`;
  return undefined;
};

export const validateActivityNotes = (value: string) =>
  value.trim().length > ACTIVITY_NOTES_MAX
    ? `Notes must be at most ${ACTIVITY_NOTES_MAX} characters`
    : undefined;

export const TICKET_SUBJECT_MAX = 200;
export const TICKET_DESCRIPTION_MAX = 10000;
export const TICKET_MESSAGE_MAX = 5000;

/** Mirrors the backend rule: trimmed, 1-200 characters. */
export const validateTicketSubject = (value: string) => {
  const subject = value.trim();
  if (!subject) return "Enter a subject";
  if (subject.length > TICKET_SUBJECT_MAX)
    return `Subject must be at most ${TICKET_SUBJECT_MAX} characters`;
  return undefined;
};

export const validateTicketCustomer = (value: string) =>
  value ? undefined : "Choose a customer";

export const validateTicketDescription = (value: string) =>
  value.trim().length > TICKET_DESCRIPTION_MAX
    ? `Description must be at most ${TICKET_DESCRIPTION_MAX} characters`
    : undefined;

/** Mirrors the backend rule: trimmed, 1-5,000 characters. */
export const validateTicketMessage = (value: string) => {
  const body = value.trim();
  if (!body) return "Write a message first";
  if (body.length > TICKET_MESSAGE_MAX)
    return `Message must be at most ${TICKET_MESSAGE_MAX} characters`;
  return undefined;
};

export const ORDER_NOTES_MAX = 2000;
export const ORDER_PRODUCT_NAME_MAX = 200;
export const ORDER_QUANTITY_MAX = 10_000;
export const ORDER_UNIT_PRICE_MAX = 1_000_000_000;
export const ORDER_ITEMS_MAX = 100;

export const validateOrderCustomer = (value: string) =>
  value ? undefined : "Choose a customer";

export const validateOrderNotes = (value: string) =>
  value.trim().length > ORDER_NOTES_MAX
    ? `Notes must be at most ${ORDER_NOTES_MAX} characters`
    : undefined;

export const validateOrderProductName = (value: string) => {
  const name = value.trim();
  if (!name) return "Enter a product name";
  if (name.length > ORDER_PRODUCT_NAME_MAX)
    return `Name must be at most ${ORDER_PRODUCT_NAME_MAX} characters`;
  return undefined;
};

export const validateOrderQuantity = (value: string) => {
  const text = value.trim();
  if (
    !/^\d+$/.test(text) ||
    Number(text) < 1 ||
    Number(text) > ORDER_QUANTITY_MAX
  )
    return `Enter a whole number from 1 to ${ORDER_QUANTITY_MAX.toLocaleString("en-US")}`;
  return undefined;
};

export const validateOrderUnitPrice = (value: string) => {
  const text = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    return "Enter a price of 0 or more with at most 2 decimals";
  if (Number(text) > ORDER_UNIT_PRICE_MAX)
    return "Price must be at most 1,000,000,000.00";
  return undefined;
};
