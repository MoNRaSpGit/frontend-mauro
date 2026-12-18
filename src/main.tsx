import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import "./styles.css";

// FUERA DE SERVICIO (18/12/2026, pedido explicito): el sistema "Mauro" viejo no va mas. El cliente
// ahora usa Logic Lab Market (frontend-market, cliente "mauro"). Esta pagina reemplaza a toda la app.
// La version que andaba quedo en el tag git "mauro-ultimo-activo" (commit 78029d6) por si hiciera falta volver.
const MARKET_URL = "https://monraspgit.github.io/frontend-market/";

// Si alguien lo tenia instalado como app, se suelta el service worker y el cache viejo.
if ("serviceWorker" in navigator) {
  void navigator.serviceWorker.getRegistrations().then((registrations) => registrations.forEach((registration) => void registration.unregister()));
}
if ("caches" in window) {
  void caches.keys().then((keys) => keys.forEach((key) => void caches.delete(key)));
}

const splash = document.getElementById("splash");
if (splash) splash.remove();

function OutOfService() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        padding: 24,
        textAlign: "center",
        fontFamily: "Inter, 'Segoe UI', sans-serif",
        color: "#0f172a",
        background: "#f8fafc"
      }}
    >
      <p style={{ margin: 0, fontSize: "4.5rem", fontWeight: 900, lineHeight: 1, color: "#cbd5e1" }}>404</p>
      <h1 style={{ margin: 0, fontSize: "1.8rem" }}>Fuera de servicio</h1>
      <p style={{ margin: 0, maxWidth: 360, color: "#475569" }}>Este sistema ya no está disponible. Ahora se usa Logic Lab Market.</p>
      <a
        href={MARKET_URL}
        style={{ marginTop: 8, padding: "14px 26px", borderRadius: 14, background: "#0f172a", color: "#fff", fontWeight: 800, textDecoration: "none" }}
      >
        Ir a Logic Lab Market
      </a>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <OutOfService />
  </StrictMode>
);
