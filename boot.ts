import "./style.css";
import "./tour.css";
import { route, available } from "./progress";
import { inMatch, invited } from "./match";
const requested = new URLSearchParams(location.search).get("level");
const stop = route.find((l) => l.name.toLowerCase() === requested);
if (stop && (inMatch || available(stop.id))) {
  document.querySelector("main")!.hidden = false;
  void import("./main");
} else {
  if (requested && !invited) history.replaceState(null, "", "/");
  void import("./tour");
}
