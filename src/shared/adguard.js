(() => {
  if (window.adguardInjected) return;
  window.adguardInjected = true;
  const hiddenCSS = ["#__ffYoutube1", "#__ffYoutube2", "#__ffYoutube3", "#__ffYoutube4", "#feed-pyv-container", "#feedmodule-PRO", "#homepage-chrome-side-promo", "#merch-shelf", "#offer-module", '#pla-shelf > ytd-pla-shelf-renderer[class="style-scope ytd-watch"]', "#pla-shelf", "#premium-yva", "#promo-info", "#promo-list", "#promotion-shelf", "#related > ytd-watch-next-secondary-results-renderer > #items > ytd-compact-promoted-video-renderer.ytd-watch-next-secondary-results-renderer", "#search-pva", "#shelf-pyv-container", "#video-masthead", "#watch-branded-actions", "#watch-buy-urls", "#watch-channel-brand-div", "#watch7-branded-banner", "#YtKevlarVisibilityIdentifier", "#YtSparklesVisibilityIdentifier", ".carousel-offer-url-container", ".companion-ad-container", ".GoogleActiveViewElement", '.list-view[style="margin: 7px 0pt;"]', ".promoted-sparkles-text-search-root-container", ".promoted-videos", ".searchView.list-view", ".sparkles-light-cta", ".watch-extra-info-column", ".watch-extra-info-right", ".ytd-carousel-ad-renderer", ".ytd-compact-promoted-video-renderer", ".ytd-companion-slot-renderer", ".ytd-merch-shelf-renderer", ".ytd-player-legacy-desktop-watch-ads-renderer", ".ytd-promoted-sparkles-text-search-renderer", ".ytd-promoted-video-renderer", ".ytd-search-pyv-renderer", ".ytd-video-masthead-ad-v3-renderer", ".ytp-ad-action-interstitial-background-container", ".ytp-ad-action-interstitial-slot", ".ytp-ad-image-overlay", ".ytp-ad-overlay-container", ".ytp-ad-progress", ".ytp-ad-progress-list", '[class*="ytd-display-ad-"]', '[layout*="display-ad-"]', 'a[href^="http://www.youtube.com/cthru?"]', 'a[href^="https://www.youtube.com/cthru?"]', "ytd-action-companion-ad-renderer", "ytd-banner-promo-renderer", "ytd-compact-promoted-video-renderer", "ytd-companion-slot-renderer", "ytd-display-ad-renderer", "ytd-promoted-sparkles-text-search-renderer", "ytd-promoted-sparkles-web-renderer", "ytd-search-pyv-renderer", "ytd-single-option-survey-renderer", "ytd-video-masthead-ad-advertiser-info-renderer", "ytd-video-masthead-ad-v3-renderer", "YTM-PROMOTED-VIDEO-RENDERER"];
  const hideElements = () => {
    const selectors = hiddenCSS;
    if (!selectors) {
      return;
    }
    const rule = selectors.join(", ") + " { display: none!important; }";
    const style = document.createElement("style");
    style.textContent = rule;
    document.head.appendChild(style);
  };
  const observeDomChanges = callback => {
    const domMutationObserver = new MutationObserver(mutations => {
      callback(mutations);
    });
    domMutationObserver.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  };
  const hideDynamicAds = () => {
    const elements = document.querySelectorAll("#contents > ytd-rich-item-renderer ytd-display-ad-renderer");
    if (elements.length === 0) {
      return;
    }
    elements.forEach(el => {
      if (el.parentNode && el.parentNode.parentNode) {
        const parent = el.parentNode.parentNode;
        if (parent.localName === "ytd-rich-item-renderer") {
          parent.style.display = "none";
        }
      }
    });
  };
  const autoSkipAds = () => {
    if (document.querySelector(".ad-showing")) {
      const video = document.querySelector("video");
      if (video && video.duration) {
        video.currentTime = video.duration;
        setTimeout(() => {
          const skipBtn = document.querySelector("button.ytp-ad-skip-button");
          if (skipBtn) {
            skipBtn.click();
          }
        }, 100);
      }
    }
  };
  const overrideObject = (obj, propertyName, overrideValue) => {
    if (!obj) {
      return false;
    }
    let overriden = false;
    for (const key in obj) {
      if (obj.hasOwnProperty(key) && key === propertyName) {
        obj[key] = overrideValue;
        overriden = true;
      } else if (obj.hasOwnProperty(key) && typeof obj[key] === "object") {
        if (overrideObject(obj[key], propertyName, overrideValue)) {
          overriden = true;
        }
      }
    }
    return overriden;
  };
  const jsonOverride = (propertyName, overrideValue) => {
    const nativeJSONParse = JSON.parse;
    JSON.parse = (...args) => {
      const obj = nativeJSONParse.apply(this, args);
      overrideObject(obj, propertyName, overrideValue);
      return obj;
    };
    Response.prototype.json = new Proxy(Response.prototype.json, {
      async apply(...args) {
        const result = await Reflect.apply(...args);
        overrideObject(result, propertyName, overrideValue);
        return result;
      }
    });
  };
  jsonOverride("adPlacements", []);
  jsonOverride("playerAds", []);
  const start = () => {
    hideElements();
    hideDynamicAds();
    autoSkipAds();
    observeDomChanges(() => {
      hideDynamicAds();
      autoSkipAds();
    });
  };
  if (document.head) start();else document.addEventListener("DOMContentLoaded", start, {
    once: true
  });
})();
