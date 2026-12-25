export interface Product {
  id: string;
  name: string;
  price: number;
}

export interface CrossValidation {
  /** Productos de la UI presentes en la respuesta (mismo ID), tengan o no diferencias. */
  found: Product[];
  discrepancies: string[];
}

const PRICE_TOLERANCE = 0.01;

/**
 * Compara por ID de producto, que está en la tarjeta y en la respuesta. Un match por parecido de nombre
 * puede emparejar dos productos distintos ("control para ps5" / "control para ps4") y esconder el error.
 */
export function crossValidate(uiProducts: Product[], apiProducts: Product[]): CrossValidation {
  const apiById = new Map(apiProducts.map((product) => [product.id, product]));
  const result: CrossValidation = { found: [], discrepancies: [] };

  for (const ui of uiProducts) {
    const api = apiById.get(ui.id);
    if (!api) {
      result.discrepancies.push(`[${ui.id}] "${ui.name}" está en la UI pero no en la respuesta`);
      continue;
    }
    result.found.push(ui);
    if (normalize(ui.name) !== normalize(api.name)) {
      result.discrepancies.push(`[${ui.id}] nombre: UI "${ui.name}" / respuesta "${api.name}"`);
    }
    if (Math.abs(ui.price - api.price) > PRICE_TOLERANCE) {
      result.discrepancies.push(`[${ui.id}] precio: UI ${ui.price} / respuesta ${api.price}`);
    }
  }
  return result;
}

function normalize(name: string): string {
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
}
