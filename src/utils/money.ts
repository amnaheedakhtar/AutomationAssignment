/** Parse the site's price format, e.g. "Rs. 1,500" -> 1500. Throws on unparseable text. */
export function parsePrice(text: string): number {
  const digits = text.replace(/[^0-9.]/g, '');
  const value = Number(digits);
  if (!digits || Number.isNaN(value)) {
    throw new Error(`Cannot parse price from "${text}"`);
  }
  return value;
}

export function lineTotal(unitPrice: number, quantity: number): number {
  return unitPrice * quantity;
}
