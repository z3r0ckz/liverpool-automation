/**
 * Primer importe de un texto: "$17,599.00$27,076.00" → 17599.
 * En una tarjeta con descuento el primero es el precio vigente y el segundo el tachado.
 */
export function parsePrice(text: string): number {
  const amount = text.match(/\$\s*(\d[\d,]*(?:\.\d{1,2})?)/)?.[1];
  if (!amount) throw new Error(`No se encontró un precio en "${text}"`);
  return Number(amount.replace(/,/g, ''));
}
