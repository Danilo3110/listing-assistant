// Server Actions are public POST endpoints: their arguments are whatever the request carried,
// whatever the TypeScript types say. These checks turn odd input into a normal refusal.

/** A database id: a positive whole number. */
export function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** A string key such as a user or invite id. */
export function isKey(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 200;
}

/** A form object's string field, or '' when it's missing or not a string. */
export function textField(values: unknown, key: string) {
  const value =
    values && typeof values === 'object' ? (values as Record<string, unknown>)[key] : undefined;
  return typeof value === 'string' ? value : '';
}
