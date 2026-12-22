import "./style.css";
import "./tour.css";
import { route, available } from "./progress";
import { inMatch, invited } from "./match";
const params = new URLSearchParams(location.search);
const requested = params.get("level");
const stop = route.find((l) => l.name.toLowerCase() === requested);
if (stop && (inMatch || (!invited && available(stop.id)))) {
  document.querySelector("main")!.hidden = false;
  void import("./main");
} else if (!invited && (requested || params.has("tour"))) {
  if (requested) history.replaceState(null, "", "/?tour");
  void import("./tour");
} else {
  void import("./title");
}
