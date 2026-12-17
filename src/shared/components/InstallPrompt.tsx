import { useEffect, useState } from "react";

// Cartel "Instalar" propio (17/12/2026, pedido explicito): Chrome avisa con el
// evento beforeinstallprompt cuando la app se puede instalar; lo guardamos y
// lo disparamos con nuestro boton. Si ya esta instalada (modo standalone) o
// el navegador no lo soporta (iPhone), no se muestra nada.
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    function onBefore(event: Event) {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    }
    function onInstalled() {
      setInstallEvent(null);
    }
    window.addEventListener("beforeinstallprompt", onBefore);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBefore);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!installEvent) return null;

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  }

  return (
    <div className="mauro-install">
      <span>Instalá la app en tu tablet</span>
      <button type="button" className="mauro-install__btn" onClick={() => void install()}>
        Instalar
      </button>
      <button type="button" className="mauro-install__close" onClick={() => setInstallEvent(null)} aria-label="Cerrar">
        ✕
      </button>
    </div>
  );
}
