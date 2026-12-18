/**
 * Parse the site's price format, e.g. "Rs. 1,500" -> 1500. Throws on unparseable text.
 * Takes the first number in the text, so the dot in the "Rs." currency prefix is not
 * mistaken for a decimal point ("Rs. 500" must be 500, not 0.5).
 */
export function parsePrice(text: string): number {
  const match = text.match(/\d[\d,]*(?:\.\d+)?/);
  const value = match ? Number(match[0].replace(/,/g, '')) : NaN;
  if (Number.isNaN(value)) {
    throw new Error(`Cannot parse price from "${text}"`);
  }
  return value;
}

export function lineTotal(unitPrice: number, quantity: number): number {
  return unitPrice * quantity;
}
