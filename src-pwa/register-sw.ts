import { register } from "register-service-worker";
import { announceUpdate } from "@/composables/appUpdate";

function applyUpdate(registration: ServiceWorkerRegistration) {
  navigator.serviceWorker.addEventListener(
    "controllerchange",
    () => window.location.reload(),
    { once: true }
  );
  registration.waiting?.postMessage({ type: "SKIP_WAITING" });
}

register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, {
  // Auch beim Start, wenn eine früher geladene Version noch wartet.
  updated(registration) {
    announceUpdate(() => applyUpdate(registration));
  },

  error(error) {
    console.error("Service Worker:", error);
  }
});
