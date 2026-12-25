import { expect, test } from '@playwright/test';
import { SearchRecord, SearchResponse, toProducts } from '../../src/api/searchResponse';
import { crossValidate, Product } from '../../src/utils/crossValidate';
import { parsePrice } from '../../src/utils/priceParser';

const product = (id: string, name: string, price: number): Product => ({ id, name, price });

function responseWith(priceInfo: SearchRecord['priceInfo']): SearchResponse {
  return {
    data: { records: [{ productId: '1', title: 'Control', priceInfo }], pageInfo: { totalRecordCount: 1 } },
  };
}

test('parsePrice toma el precio vigente, no el tachado', () => {
  expect(parsePrice('$17,599.00$27,076.00 ')).toBe(17599);
  expect(parsePrice('$305.50')).toBe(305.5);
  expect(() => parsePrice('Agotado')).toThrow(/No se encontró/);
});

test('el precio de la respuesta es el promocional cuando existe', () => {
  const promo = responseWith({ salePrice: 1119, listPrice: { price: 1119 }, promoPrice: { price: 559.5 } });
  expect(toProducts(promo)[0].price).toBe(559.5);
  expect(toProducts(responseWith({ listPrice: { price: 899 } }))[0].price).toBe(899);
});

test('crossValidate detecta diferencias de nombre y precio', () => {
  const { found, discrepancies } = crossValidate(
    [product('1', 'Control PS5', 100), product('2', 'Cargador', 50)],
    [product('1', 'Control  ps5', 100), product('2', 'Cargador USB', 60)],
  );
  expect(found).toHaveLength(2);
  expect(discrepancies).toEqual([
    '[2] nombre: UI "Cargador" / respuesta "Cargador USB"',
    '[2] precio: UI 50 / respuesta 60',
  ]);
});

test('crossValidate no empareja productos parecidos con distinto ID', () => {
  const { found, discrepancies } = crossValidate(
    [product('1', 'Control para PS5', 100)],
    [product('9', 'Control para PS5', 100)],
  );
  expect(found).toHaveLength(0);
  expect(discrepancies).toHaveLength(1);
});
