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
