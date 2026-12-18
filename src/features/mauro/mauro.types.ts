export type MauroProductStatus = "active" | "inactive";

export type MauroProduct = {
  id: number;
  name: string;
  barcode: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  status: MauroProductStatus;
  createdAt: string;
  updatedAt: string;
};

export type MauroPaymentMethod = "efectivo" | "tarjeta" | "credito";

export type MauroSale = {
  id: number;
  totalAmount: number;
  itemsCount: number;
  paymentMethod: MauroPaymentMethod;
  createdAt: string;
};

export type CartItem = {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string | null;
  // Stock del producto del catalogo (las lineas manuales no tienen).
  stock?: number;
  // Codigo desconocido escaneado (si se usara): al editar la linea se crea el producto.
  pendingBarcode?: string | null;
};

// "Panel de control" -- Modo Pro (24/09/2026): ventas, ganancia (30% de
// las ventas) y el detalle de cada venta del dia ("Movimientos").
export type MauroSaleMovementItem = {
  name: string;
  quantity: number;
  // Pedido explicito (24/09/2026): "hacerle click a la venta que muestre
  // en detalle los productos, uno arriba del otro, con el precio".
  unitPrice: number;
  lineTotal: number;
};

export type MauroSaleMovement = {
  id: number;
  displayNumber: number;
  createdAt: string;
  totalAmount: number;
  paymentMethod: MauroPaymentMethod;
  items: MauroSaleMovementItem[];
};

export type MauroAccountPayment = {
  id: number;
  clientId: number;
  amount: number;
  createdAt: string;
  closedByPaymentId: number | null;
  voided: boolean;
};

export type MauroAccountHistory = {
  clients: MauroClient[];
  entries: MauroAccountEntry[];
  payments: MauroAccountPayment[];
};

export type MauroSalesSummary = {
  date: string;
  salesCount: number;
  totalAmount: number;
  profitAmount: number;
  profitMarginRatio: number;
  sales: MauroSaleMovement[];
  // Cobros de cuentas del dia (no suman a las ventas).
  accountPayments?: { id: number; clientName: string; amount: number; createdAt: string }[];
  accountPaymentsAmount?: number;
};

// Clientes / cuenta corriente (06/10/2026): venta a credito ligada a un
// cliente. El saldo es siempre la suma de sus boletas (account entries)
// abiertas -- no hay un numero de saldo guardado aparte.
export type MauroClient = {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  createdAt: string;
  deletedAt?: string | null;
};

export type MauroAccountEntryItem = {
  productName: string;
  quantity: number;
  unitPrice: number;
};

export type MauroAccountEntry = {
  id: number;
  clientId: number;
  saleId: number | null;
  total: number;
  items: MauroAccountEntryItem[];
  createdAt: string;
  closedByPaymentId: number | null;
  voided: boolean;
};
