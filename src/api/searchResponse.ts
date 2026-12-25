import { Product } from '../utils/crossValidate';

/** Partes de la respuesta de `POST /api/plp/search` que usa el framework. */
export interface SearchResponse {
  data: {
    records: SearchRecord[];
    pageInfo: { totalRecordCount: number };
  };
}

export interface SearchRecord {
  productId: string;
  title: string;
  priceInfo: {
    promoPrice?: { price?: number };
    salePrice?: number;
    listPrice?: { price?: number };
  };
}

/** La UI muestra el precio promocional cuando existe; `salePrice` puede ser todavía el precio sin promoción. */
export function displayedPrice({ priceInfo }: SearchRecord): number | undefined {
  return priceInfo.promoPrice?.price ?? priceInfo.salePrice ?? priceInfo.listPrice?.price;
}

export function toProducts(response: SearchResponse): Product[] {
  return response.data.records.map((record) => {
    const price = displayedPrice(record);
    if (price === undefined) throw new Error(`Producto ${record.productId} sin precio en la respuesta`);
    return { id: record.productId, name: record.title, price };
  });
}
