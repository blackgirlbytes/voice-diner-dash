import "./style.css";
import "./tour.css";
import { route, available } from "./progress";
const requested = new URLSearchParams(location.search).get("level");
const stop = route.find((l) => l.name.toLowerCase() === requested);
if (stop && available(stop.id)) {
  document.querySelector("main")!.hidden = false;
  void import("./main");
} else {
  if (requested) history.replaceState(null, "", "/");
  void import("./tour");
}
