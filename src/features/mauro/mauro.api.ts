import { API_BASE_URL } from "../../shared/config/api";
import type {
  CartItem,
  MauroAccountEntry,
  MauroAccountHistory,
  MauroAccountPayment,
  MauroClient,
  MauroPaymentMethod,
  MauroProduct,
  MauroSale,
  MauroSalesSummary
} from "./mauro.types";

// Sin imagenes (pedido del usuario, 17/12/2026): el backend de Mauro no las
// maneja; aca el producto siempre trae imageUrl null.
type RawMauroProduct = Omit<MauroProduct, "imageUrl">;

type ProductResponse = {
  item: MauroProduct;
};

function mapProduct(raw: RawMauroProduct): MauroProduct {
  return { ...raw, imageUrl: null };
}

type SaleResponse = {
  item: MauroSale;
};

export function normalizeBarcode(barcode: string) {
  return barcode.trim().replace(/\s+/g, "");
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Producto no encontrado.");
    }

    const fallbackText = await response.text().catch(() => "");
    let parsedMessage: string | undefined;
    try {
      const parsed = JSON.parse(fallbackText) as { message?: string | string[] };
      parsedMessage = Array.isArray(parsed.message) ? parsed.message[0] : parsed.message;
    } catch {
      // El cuerpo no era JSON, se usa el texto crudo como fallback.
    }
    throw new Error(parsedMessage || fallbackText || `HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function findProductByBarcode(barcode: string): Promise<ProductResponse> {
  const normalizedBarcode = normalizeBarcode(barcode);

  const response = await fetch(`${API_BASE_URL}/mauro/products/barcode/${encodeURIComponent(normalizedBarcode)}`, {
    cache: "no-store"
  });
  const raw = await readJson<{ item: RawMauroProduct }>(response);
  return { item: mapProduct(raw.item) };
}

export async function createProduct(barcode: string, name: string, price: number, stock = 0): Promise<ProductResponse> {
  const response = await fetch(`${API_BASE_URL}/mauro/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ barcode: normalizeBarcode(barcode), name, price, stock })
  });

  const raw = await readJson<{ item: RawMauroProduct }>(response);
  return { item: mapProduct(raw.item) };
}

// Pestaña Stock: productos (solo con stock, o los que coinciden con el texto: nombre o codigo).
export async function listProducts(search: string, withStock: boolean): Promise<MauroProduct[]> {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (withStock) params.set("withStock", "1");
  const response = await fetch(`${API_BASE_URL}/mauro/products?${params.toString()}`, { headers: { Accept: "application/json" } });
  const raw = await readJson<{ items: RawMauroProduct[] }>(response);
  return raw.items.map(mapProduct);
}

export async function setProductStock(productId: number, stock: number): Promise<MauroProduct> {
  const response = await fetch(`${API_BASE_URL}/mauro/products/${productId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stock })
  });
  const raw = await readJson<{ item: RawMauroProduct }>(response);
  return mapProduct(raw.item);
}

export async function updateProduct(productId: number, name: string, price: number, stock?: number): Promise<ProductResponse> {
  const response = await fetch(`${API_BASE_URL}/mauro/products/${productId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, price, ...(stock === undefined ? {} : { stock }) })
  });

  const raw = await readJson<{ item: RawMauroProduct }>(response);
  return { item: mapProduct(raw.item) };
}

function toSaleItems(items: CartItem[]) {
  return items.map((item) => ({
    // Los ids negativos son lineas manuales locales (sin codigo, nunca guardadas
    // como producto real): el backend los recibe sin productId.
    productId: item.productId > 0 ? item.productId : null,
    name: item.name,
    price: item.price,
    quantity: item.quantity
  }));
}

export async function createSale(items: CartItem[], paymentMethod: MauroPaymentMethod) {
  const response = await fetch(`${API_BASE_URL}/mauro/sales`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ paymentMethod, items: toSaleItems(items) })
  });

  return readJson<SaleResponse>(response);
}

// Panel de control: ventas, ganancia estimada y detalle de cada venta del
// dia. Sin `date` (YYYY-MM-DD), es hoy.
export async function getSalesSummary(date?: string): Promise<MauroSalesSummary> {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  const response = await fetch(`${API_BASE_URL}/mauro/sales/summary${query}`, { cache: "no-store" });
  return readJson<MauroSalesSummary>(response);
}

// Clientes / cuenta corriente: "Fiar" en vez de "Cobrar".
export async function listClients(): Promise<MauroClient[]> {
  const response = await fetch(`${API_BASE_URL}/mauro/clients`, { cache: "no-store" });
  return readJson<MauroClient[]>(response);
}

export async function createClient(name: string, phone?: string, address?: string): Promise<MauroClient> {
  const response = await fetch(`${API_BASE_URL}/mauro/clients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, phone, address })
  });
  return readJson<MauroClient>(response);
}

export async function deleteClient(clientId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/mauro/clients/${clientId}`, { method: "DELETE" });
  await readJson<{ ok: true }>(response);
}

export async function listAccountEntries(clientId?: number): Promise<MauroAccountEntry[]> {
  const query = clientId ? `?clientId=${clientId}` : "";
  const response = await fetch(`${API_BASE_URL}/mauro/account-entries${query}`, { cache: "no-store" });
  return readJson<MauroAccountEntry[]>(response);
}

// Fiar: venta y boleta en un solo paso. Con el mismo requestId no se repite.
export async function createCreditSale(requestId: string, clientId: number, items: CartItem[]): Promise<MauroAccountEntry> {
  const response = await fetch(`${API_BASE_URL}/mauro/credit-sales`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestId, clientId, items: toSaleItems(items) })
  });
  return readJson<MauroAccountEntry>(response);
}

export async function listAccountPayments(): Promise<MauroAccountPayment[]> {
  const response = await fetch(`${API_BASE_URL}/mauro/account-payments`, { cache: "no-store" });
  return readJson<MauroAccountPayment[]>(response);
}

// Pago total (settle) o parcial de una cuenta.
export async function registerAccountPayment(payment: {
  requestId: string;
  clientId: number;
  amount: number;
  settle: boolean;
}): Promise<{ payment: MauroAccountPayment; balanceAfter: number }> {
  const response = await fetch(`${API_BASE_URL}/mauro/account-payments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payment)
  });
  return readJson<{ payment: MauroAccountPayment; balanceAfter: number }>(response);
}

export async function getAccountHistory(): Promise<MauroAccountHistory> {
  const response = await fetch(`${API_BASE_URL}/mauro/account-history`, { cache: "no-store" });
  return readJson<MauroAccountHistory>(response);
}
