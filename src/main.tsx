import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { App } from "./App";
import { AppUpdateNotice } from "./shared/components/AppUpdateNotice";
import { InstallPrompt } from "./shared/components/InstallPrompt";
import "./styles/global.css";
import "./styles.css";

// PWA solo en produccion (mismo criterio que frontend-planilla).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <AppUpdateNotice />
    <InstallPrompt />
    <ToastContainer position="bottom-right" autoClose={3200} hideProgressBar newestOnTop closeButton pauseOnFocusLoss={false} pauseOnHover draggable={false} theme="light" />
  </StrictMode>
);
