/**
 * Shared PWA install and service-worker registration for every FormLab page.
 * Camera inference still needs the MediaPipe runtime and model from their CDNs.
 */
let deferredInstallPrompt = null;
const existingButton = document.querySelector("#installButton");
const isStandalone = window.matchMedia?.("(display-mode: standalone)")?.matches
  || window.navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

function createInstallButton() {
  if (existingButton) return existingButton;
  const backLink = document.querySelector(".back-link");
  if (!backLink) return null;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pwa-install-control";
  button.textContent = "Install FormLab";
  button.setAttribute("aria-label", "Install FormLab on this device");
  backLink.insertAdjacentElement("afterend", button);
  return button;
}

const installButton = createInstallButton();
if (installButton) {
  installButton.hidden = isStandalone || !isIOS;
  installButton.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      installButton.disabled = true;
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
        installButton.hidden = true;
      } catch (error) {
        console.warn("The install prompt could not be opened:", error);
      } finally {
        installButton.disabled = false;
      }
      return;
    }
    if (isIOS && !isStandalone) {
      window.alert("To install FormLab on iPhone or iPad: open this page in Safari, tap Share, then choose Add to Home Screen.");
    }
  });
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (installButton && !isStandalone) {
    installButton.hidden = false;
    installButton.textContent = "Install FormLab";
  }
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  if (installButton) installButton.hidden = true;
});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  const workerUrl = new URL("./service-worker.js", import.meta.url);
  const scopeUrl = new URL("./", import.meta.url);
  navigator.serviceWorker.register(workerUrl, { scope: scopeUrl.pathname })
    .catch((error) => console.warn("Offline app shell could not be registered:", error));
}
