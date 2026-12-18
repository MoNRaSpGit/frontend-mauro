import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { createCreditSale, createProduct, createSale, findProductByBarcode, listClients, normalizeBarcode, updateProduct } from "./mauro.api";
import { ManualProductModal } from "./components/ManualProductModal";
import { ScannerCart } from "./components/ScannerCart";
import { ScannerCheckout } from "./components/ScannerCheckout";
import { ScannerInput } from "./components/ScannerInput";
import { StockScreen } from "./screens/StockScreen";
import { ScannerQuickAddModal } from "./components/ScannerQuickAddModal";
import { SelectClientModal } from "./components/SelectClientModal";
import { useMauroCart } from "./hooks/useMauroCart";
import { createRequestKeeper } from "./mauro.account";
import type { MauroClient } from "./mauro.types";
import { printSaleTicket } from "./services/mauro.print";
import { ClientesScreen } from "./screens/ClientesScreen";
import { MauroDashboardScreen } from "./screens/MauroDashboardScreen";
import { setAppBusy } from "../../shared/state/appActivity";

// Mauro (17/12/2026): version basica de Piloto -- escaner, carrito, cobrar
// (con ticket), fiar a cuenta corriente, clientes y panel de control. Sin
// cajas multiples, sin imagenes, sin modo Pro ni tablet de fondo. Lo demas se
// va sumando a pedido.
type MauroTopTab = "productos" | "stock" | "panel" | "clientes";

const NOT_FOUND_MESSAGE = "Producto no encontrado.";
// No se elige medio de pago en la UI (igual que Piloto): siempre efectivo.
const FIXED_PAYMENT_METHOD = "efectivo" as const;
// Atajo de teclado: cualquiera de las 4 flechas abre "Producto manual". Arriba
// y abajo abren incluso escribiendo; izquierda y derecha se dejan para mover
// el cursor dentro de un campo de texto.
const DOMINANT_ARROW_KEYS = new Set(["ArrowUp", "ArrowDown"]);
const ARROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
// Una sola caja (Caja 1).
const SINGLE_REGISTER = [1];

const ACTIVE_TAB_STORAGE_KEY = "mauro-active-top-tab";
const VALID_TOP_TABS: MauroTopTab[] = ["productos", "stock", "panel", "clientes"];

function loadStoredTopTab(): MauroTopTab | null {
  try {
    const stored = window.localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
    return VALID_TOP_TABS.includes(stored as MauroTopTab) ? (stored as MauroTopTab) : null;
  } catch {
    return null;
  }
}

export function MauroHomePage() {
  const [barcodeInput, setBarcodeInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const [quickAddBarcode, setQuickAddBarcode] = useState<string | null>(null);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [activeTopTab, setActiveTopTab] = useState<MauroTopTab>(() => loadStoredTopTab() ?? "productos");
  const [fiarClients, setFiarClients] = useState<MauroClient[] | null>(null);
  const [isFiarSubmitting, setIsFiarSubmitting] = useState(false);
  const creditRequest = useRef(createRequestKeeper());

  const { cartItems, lastScannedProductId, addProduct, addManualItem, addOne, removeOne, updateItem, clearCart, total } =
    useMauroCart(SINGLE_REGISTER);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, activeTopTab);
    } catch {
      // ignore
    }
  }, [activeTopTab]);

  // Al cerrarse cualquier modal, el foco vuelve al campo del escaner para
  // seguir escaneando sin tocar nada.
  useEffect(() => {
    if (!isCheckoutOpen && !quickAddBarcode && !isManualOpen && editingProductId === null && fiarClients === null) {
      setFocusSignal((signal) => signal + 1);
    }
  }, [isCheckoutOpen, quickAddBarcode, isManualOpen, editingProductId, fiarClients]);

  // Al volver a "Productos", el cursor queda en el campo del escaner.
  useEffect(() => {
    if (activeTopTab === "productos") {
      setFocusSignal((signal) => signal + 1);
    }
  }, [activeTopTab]);

  // Le avisa a AppUpdateNotice si es seguro actualizar solo: "ocupada" =
  // hay un modal abierto o productos cargados en el carrito.
  const hasPendingProducts = cartItems.length > 0;
  useEffect(() => {
    setAppBusy(hasPendingProducts || isCheckoutOpen || !!quickAddBarcode || isManualOpen || editingProductId !== null);
    return () => setAppBusy(false);
  }, [hasPendingProducts, isCheckoutOpen, quickAddBarcode, isManualOpen, editingProductId]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (activeTopTab !== "productos" || !ARROW_KEYS.has(event.key)) return;

      const target = event.target as HTMLElement | null;
      const isEditable =
        !!target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (isEditable && !DOMINANT_ARROW_KEYS.has(event.key)) return;

      if (isCheckoutOpen || quickAddBarcode || editingProductId !== null || fiarClients !== null) return;

      event.preventDefault();
      setIsManualOpen(true);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTopTab, isCheckoutOpen, quickAddBarcode, editingProductId, fiarClients]);

  function handleEmptyEnter() {
    if (!cartItems.length) return;
    setIsCheckoutOpen(true);
  }

  function handleRemoveOne(productId: number) {
    removeOne(productId);
    setFocusSignal((signal) => signal + 1);
  }

  function handleAddOne(productId: number) {
    addOne(productId);
    setFocusSignal((signal) => signal + 1);
  }

  // Escanear: si el codigo existe se suma al carrito; si no, se abre el alta
  // rapida para cargarlo (nombre y precio) y queda en el carrito.
  async function handleSearch(barcode: string) {
    setIsLoading(true);
    setError("");

    try {
      const response = await findProductByBarcode(barcode);
      addProduct(response.item);
    } catch (searchError) {
      const message = searchError instanceof Error ? searchError.message : "No se pudo buscar el producto.";
      if (message === NOT_FOUND_MESSAGE) {
        setQuickAddBarcode(normalizeBarcode(barcode));
      } else {
        setError(message);
      }
    } finally {
      setIsLoading(false);
      setBarcodeInput("");
    }
  }

  async function handleQuickAddConfirm(name: string, price: number, stock: number) {
    if (!quickAddBarcode) return false;

    try {
      const response = await createProduct(quickAddBarcode, name, price, stock);
      addProduct(response.item);
      setQuickAddBarcode(null);
      setFocusSignal((signal) => signal + 1);
      return true;
    } catch (createError) {
      toast.error(createError instanceof Error ? createError.message : "No se pudo guardar el producto.");
      return false;
    }
  }

  // Editar nombre/precio de un producto del carrito: se guarda en el catalogo.
  async function handleEditCartItem(productId: number, changes: { name: string; price: number; stock?: number }) {
    // Ids negativos o cero son lineas manuales locales (sin producto en el
    // catalogo): solo se actualiza el carrito.
    if (productId <= 0) {
      updateItem(productId, changes);
      return true;
    }

    try {
      await updateProduct(productId, changes.name, changes.price, changes.stock);
      updateItem(productId, changes);
      toast.success("Producto actualizado.");
      return true;
    } catch (updateError) {
      toast.error(updateError instanceof Error ? updateError.message : "No se pudo guardar el producto.");
      return false;
    }
  }

  function handleManualConfirm(price: number) {
    addManualItem(price, "Producto Manual");
    setIsManualOpen(false);
  }

  // Cobrar: la venta se confirma primero; el ticket se imprime aparte, sin
  // esperar, asi un problema de impresora nunca traba la venta.
  async function handleCharge(shouldPrint: boolean) {
    try {
      const ticketItems = cartItems;
      const ticketTotal = total;
      await createSale(cartItems, FIXED_PAYMENT_METHOD);
      clearCart();
      toast.success("Venta confirmada.");

      if (shouldPrint) {
        void printSaleTicket({
          externalId: `mauro-${Date.now()}`,
          chargedAtIso: new Date().toISOString(),
          paymentMethod: FIXED_PAYMENT_METHOD,
          items: ticketItems,
          total: ticketTotal
        }).catch((printError) => {
          toast.error(printError instanceof Error ? `No se pudo imprimir: ${printError.message}` : "No se pudo imprimir el ticket.");
        });
      }

      return true;
    } catch (chargeError) {
      toast.error(chargeError instanceof Error ? chargeError.message : "No se pudo confirmar la venta.");
      return false;
    }
  }

  // Fiar: boton aparte de "Cobrar". Venta y boleta se guardan juntas.
  async function handleOpenFiar() {
    try {
      const clients = await listClients();
      setFiarClients(clients);
    } catch (fiarError) {
      toast.error(fiarError instanceof Error ? fiarError.message : "No se pudieron cargar los clientes.");
    }
  }

  async function handleConfirmFiar(clientId: number) {
    setIsFiarSubmitting(true);
    try {
      // Misma venta + mismo cliente = mismo identificador: reintentar despues
      // de un corte no la anota dos veces.
      const requestId = creditRequest.current.idFor(
        JSON.stringify([clientId, cartItems.map((item) => [item.productId, item.name, item.price, item.quantity])])
      );
      await createCreditSale(requestId, clientId, cartItems);
      creditRequest.current.done();
      clearCart();
      setFiarClients(null);
      toast.success("Venta a credito registrada.");
    } catch (chargeError) {
      toast.error(chargeError instanceof Error ? chargeError.message : "No se pudo registrar la venta a credito.");
    } finally {
      setIsFiarSubmitting(false);
    }
  }

  return (
    <main className={activeTopTab === "clientes" ? "mauro-shell mauro-shell--wide" : "mauro-shell"}>
      <header className="mauro-header mauro-header--with-nav">
        <span className="mauro-kicker">Mauro</span>

        <nav className="mauro-header-nav" role="tablist" aria-label="Secciones">
          {(
            [
              ["productos", "Productos"],
              ["stock", "Stock"],
              ["panel", "Panel de control"],
              ["clientes", "Clientes"]
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTopTab === tab}
              className={activeTopTab === tab ? "mauro-header-nav-tab is-active" : "mauro-header-nav-tab"}
              onClick={() => setActiveTopTab(tab)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {activeTopTab === "clientes" ? (
        <ClientesScreen onClose={() => setActiveTopTab("productos")} />
      ) : activeTopTab === "stock" ? (
        <StockScreen />
      ) : activeTopTab === "panel" ? (
        <MauroDashboardScreen hideAccountPayments />
      ) : (
        <>
          <ScannerInput
            value={barcodeInput}
            onChange={setBarcodeInput}
            onSubmit={handleSearch}
            onEmptyEnter={handleEmptyEnter}
            isLoading={isLoading}
            error={error}
            focusSignal={focusSignal}
          />

          <button type="button" className="mauro-manual-btn" onClick={() => setIsManualOpen(true)}>
            Producto Manual
          </button>

          {cartItems.length ? (
            <>
              <ScannerCart
                items={cartItems}
                lastScannedProductId={lastScannedProductId}
                onAddOne={handleAddOne}
                onRemoveOne={handleRemoveOne}
                onEdit={handleEditCartItem}
                editingProductId={editingProductId}
                onSetEditingProductId={setEditingProductId}
              />
              <ScannerCheckout
                total={total}
                isOpen={isCheckoutOpen}
                onOpen={() => setIsCheckoutOpen(true)}
                onClose={() => setIsCheckoutOpen(false)}
                onCharge={handleCharge}
                canPrint
                onFiar={() => void handleOpenFiar()}
              />
            </>
          ) : (
            <section className="mauro-empty-state">
              <p>Todavia no escaneaste ningun producto.</p>
            </section>
          )}

          {quickAddBarcode ? (
            <ScannerQuickAddModal barcode={quickAddBarcode} onClose={() => setQuickAddBarcode(null)} onConfirm={handleQuickAddConfirm} />
          ) : null}

          {isManualOpen ? (
            <ManualProductModal title="Producto Manual" onClose={() => setIsManualOpen(false)} onConfirm={handleManualConfirm} />
          ) : null}

          {fiarClients !== null ? (
            <SelectClientModal
              clients={fiarClients}
              total={total}
              isSubmitting={isFiarSubmitting}
              onClose={() => setFiarClients(null)}
              onConfirm={handleConfirmFiar}
            />
          ) : null}
        </>
      )}
    </main>
  );
}
