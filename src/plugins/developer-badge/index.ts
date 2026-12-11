import type { Plugin } from "../../api/types";
import { tooltip } from "../../components/tooltip";
import badge from "../../assets/redvern-developer.png";

const DEVELOPERS = new Set(["388114701084528640", "373554193870360576"]);
const BADGE = "fm-developer-badge";
const LABEL = "redvern developer";

export default {
  id: "developer-badge",
  name: "Developer badge",
  description: "Shows the Redvern developer badge next to the Redvern developers' names.",
  version: "1.0.0",
  author: "redvern",
  tags: ["Chat"],
  enabledByDefault: true,
  start({ api, resources }) {
    resources.style(`
      .${BADGE} { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 18px; height: 18px; margin-left: 4px; vertical-align: -4px; cursor: default; }
      .${BADGE} img { display: block; width: 18px; height: 18px; }
    `);
    api.observe("[data-user-card-trigger]", node => {
      const id = node.getAttribute("data-user-card-trigger") ?? "";
      if (!DEVELOPERS.has(id)) return;
      if (node.nextElementSibling?.classList.contains(BADGE)) return;
      const mark = document.createElement("span");
      mark.className = BADGE;
      mark.dataset.fmRoot = "";
      mark.setAttribute("role", "img");
      mark.setAttribute("aria-label", LABEL);
      const image = new Image(18, 18);
      image.src = badge;
      image.alt = "";
      mark.append(image);
      const hide = tooltip(mark, LABEL);
      node.insertAdjacentElement("afterend", mark);
      return () => {
        hide();
        mark.remove();
      };
    });
  }
} satisfies Plugin;
