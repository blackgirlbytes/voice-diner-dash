// Each edition owns its renderer and voice connection.
export function setupMode(
  active: () => boolean,
  pause: () => void,
  disconnect: () => void,
) {
  const mode = document.querySelector<HTMLButtonElement>("#switch-mode")!;
  const dialog = document.querySelector("dialog")!;
  const confirm = document.querySelector<HTMLButtonElement>("#confirm-mode")!;
  const destination = new URL("/", location.href);
  destination.search = location.search;
  destination.port = mode.dataset.port!;
  const change = () => {
    disconnect();
    location.assign(destination.href);
  };
  mode.onclick = () => {
    if (!active()) return change();
    dialog.classList.add("switching");
    dialog.addEventListener(
      "close",
      () => dialog.classList.remove("switching"),
      { once: true },
    );
    pause();
  };
  confirm.onclick = change;
}
