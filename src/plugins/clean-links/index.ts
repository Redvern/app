import type { Plugin } from "../../api/types";

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|mc_cid|mc_eid|igshid|si|feature|ref_src)$/i;
export default {
  id: "clean-links", name: "Clean tracking links", description: "Remove common tracking parameters when links are shared in chat.",
  version: "1.0.0", author: "Redvern", tags: ["Chat", "Privacy"], enabledByDefault: false,
  start({ api }) {
    api.observe("[data-message-content] a[href]", element => {
      if (!(element instanceof HTMLAnchorElement)) return;
      const link = element;
      try {
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin && url.protocol !== "https:" && url.protocol !== "http:") return;
        let changed = false;
        for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) {
          url.searchParams.delete(key);
          changed = true;
        }
        if (changed) link.href = url.toString();
      } catch {}
    });
  }
} satisfies Plugin;
