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
