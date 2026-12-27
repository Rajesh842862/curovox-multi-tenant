
(() => {
  // Visual overlay only. Never captures input or reads field values.
  if (window !== window.top ||
      document.querySelector("[data-ai-visual-cursor]")) return;

  const host = document.createElement("div");

  host.setAttribute("data-ai-visual-cursor", "");
  host.setAttribute("aria-hidden", "true");

  const supportsPopover =
    typeof host.showPopover === "function";

  if (supportsPopover) {
    host.setAttribute("popover", "manual");
  }

  const hostStyles = {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    margin: "0",
    padding: "0",
    border: "none",
    background: "transparent",
    overflow: "visible",
    zIndex: "2147483647",
    pointerEvents: "none",
    boxShadow: "none",
    maxWidth: "none",
    maxHeight: "none",
  };

  Object.entries(hostStyles).forEach(([key, value]) => {
    host.style.setProperty(
      key.replace(/[A-Z]/g, m => "-" + m.toLowerCase()),
      value,
      "important"
    );
  });

  const root = host.attachShadow({ mode: "open" });

  root.innerHTML = `
    <style>
      :host, * {
        pointer-events: none !important;
        box-sizing: border-box;
      }

      :host::backdrop {
        background: transparent !important;
        pointer-events: none !important;
      }

      .cursor {
        position: fixed;
        top: 0;
        left: 0;
        opacity: 0;
        z-index: 2147483647;
        transition:
          transform 180ms cubic-bezier(.23, 1, .32, 1),
          opacity 120ms;
      }

      .cursor.visible {
        opacity: 1;
      }

      .cursor svg {
        display: block;
        filter: drop-shadow(0 2px 3px #0007);
      }

      .label {
        position: absolute;
        top: 19px;
        left: 15px;
        padding: 3px 6px;
        border-radius: 5px;
        color: white;
        background: #7135d3;
        font: 600 11px/1.2 system-ui, sans-serif;
        white-space: nowrap;
      }

      .navigation {
        position: fixed;
        top: 12px;
        right: 12px;
        padding: 5px 8px;
        border-radius: 5px;
        color: white;
        background: #7135d3;
        font: 600 11px/1.2 system-ui, sans-serif;
        opacity: 1;
        transition: opacity 120ms;
      }

      .navigation.hidden {
        opacity: 0;
      }

      .outline {
        position: fixed;
        border: 2px solid #a960ff;
        border-radius: 5px;
        box-shadow: 0 0 0 2px #a960ff55;
        opacity: 0;
        transition: opacity 120ms;
      }

      .outline.visible {
        opacity: 1;
      }

      .ripple {
        position: fixed;
        width: 24px;
        height: 24px;
        margin: -12px;
        border: 2px solid #a960ff;
        border-radius: 50%;
        animation:
          ripple 260ms cubic-bezier(.23, 1, .32, 1)
          forwards;
      }

      @keyframes ripple {
        from {
          opacity: 1;
          transform: scale(.95);
        }

        to {
          opacity: 0;
          transform: scale(2.5);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .cursor, .outline {
          transition: none;
        }

        .ripple {
          animation: none;
          opacity: .7;
        }
      }
    </style>

    <div class="navigation">AI · page loaded</div>
    <div class="outline"></div>

    <div class="cursor">
      <svg width="23" height="28"
           viewBox="0 0 23 28"
           aria-hidden="true">
        <path
          d="M2 1.5 20.5 17l-8 .7-4 7.3z"
          fill="#873de0"
          stroke="white"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </svg>

      <span class="label">AI</span>
    </div>
  `;

  const cursor = root.querySelector(".cursor");
  const label = root.querySelector(".label");
  const outline = root.querySelector(".outline");
  const navigation = root.querySelector(".navigation");

  let outlineTimer;
  let labelTimer;
  let layerFrame = 0;
  let activeLayer = null;

  // Keep overlay above dialogs and fullscreen content.
  const getActiveLayer = () => {
    const dialogs = [...document.querySelectorAll("dialog[open]")]
      .filter(dialog => {
        try {
          return dialog.matches(":modal");
        } catch {
          return false;
        }
      });

    const fullscreen = document.fullscreenElement;

    const eligibleDialogs = fullscreen
      ? dialogs.filter(dialog => fullscreen.contains(dialog))
      : dialogs;

    return eligibleDialogs.at(-1)
      || fullscreen
      || document.documentElement;
  };

  const raiseOverlay = (force = false) => {
    const parent = getActiveLayer();

    if (!parent) return;

    const moved = host.parentNode !== parent;

    if (moved) {
      if (supportsPopover && host.matches(":popover-open")) {
        try {
          host.hidePopover();
        } catch {}
      }

      parent.appendChild(host);
    }

    if (supportsPopover && host.hasAttribute("popover")) {
      try {
        if ((force || moved) &&
            host.matches(":popover-open")) {
          host.hidePopover();
        }

        if (!host.matches(":popover-open")) {
          host.showPopover();
        }
      } catch {
        // Fallback for unsupported or restricted top-layer states.
        host.removeAttribute("popover");
      }
    }

    activeLayer = parent;
  };

  const scheduleOverlay = (force = false) => {
    if (layerFrame) {
      cancelAnimationFrame(layerFrame);
    }

    layerFrame = requestAnimationFrame(() => {
      layerFrame = 0;
      raiseOverlay(force);
    });
  };

  const layerSelector = [
    "dialog",
    "[popover]",
    ".ant-modal-root",
    ".ant-modal-wrap",
    ".ant-drawer",
    ".ant-dropdown",
    ".ant-select-dropdown",
    ".ant-popover",
    ".ant-tooltip",
    '[role="dialog"]'
  ].join(",");

  const isLayerElement = node => {
    if (!(node instanceof Element) || node === host) {
      return false;
    }

    return node.matches(layerSelector) ||
      Boolean(node.querySelector(layerSelector));
  };

  const observer = new MutationObserver(records => {
    const changed = records.some(record => {
      if (record.target === host) return false;

      if (record.type === "attributes") {
        return record.target instanceof Element &&
          record.target.matches(layerSelector);
      }

      return [...record.addedNodes, ...record.removedNodes]
        .some(isLayerElement);
    });

    if (changed || !host.isConnected) {
      scheduleOverlay(true);
    }
  });

  const mount = () => {
    if (!document.documentElement) return;

    raiseOverlay();

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "open",
        "class",
        "style",
        "hidden",
        "aria-hidden"
      ]
    });
  };

  if (document.documentElement) {
    mount();
  } else {
    document.addEventListener(
      "DOMContentLoaded",
      mount,
      { once: true }
    );
  }

  document.addEventListener("fullscreenchange", () => {
    scheduleOverlay(true);
  });

  document.addEventListener("toggle", event => {
    if (event.target !== host) {
      scheduleOverlay(true);
    }
  }, true);

  document.addEventListener("close", event => {
    if (event.target !== host) {
      scheduleOverlay(true);
    }
  }, true);

  setTimeout(() => {
    navigation.classList.add("hidden");
  }, 1600);

  const highlight = target => {
    if (!(target instanceof Element) || target === host) {
      return;
    }

    const rect = target.getBoundingClientRect();

    Object.assign(outline.style, {
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    });

    outline.classList.add("visible");

    clearTimeout(outlineTimer);

    outlineTimer = setTimeout(() => {
      outline.classList.remove("visible");
    }, 650);
  };

  const moveCursor = event => {
    if (!host.isConnected ||
        activeLayer !== getActiveLayer()) {
      raiseOverlay(true);
    }

    cursor.style.transform =
      `translate(${event.clientX}px, ${event.clientY}px)`;

    cursor.classList.add("visible");
  };

  const setLabel = text => {
    label.textContent = text;

    clearTimeout(labelTimer);

    labelTimer = setTimeout(() => {
      label.textContent = "AI";
    }, 650);
  };

  document.addEventListener("pointermove", event => {
    if (!event.isTrusted) return;

    moveCursor(event);
    highlight(event.target);

  }, { passive: true, capture: true });

  document.addEventListener("pointerdown", event => {
    if (!event.isTrusted) return;

    moveCursor(event);
    setLabel("AI · click");
    highlight(event.target);

    const ripple = document.createElement("div");

    ripple.className = "ripple";
    ripple.style.left = `${event.clientX}px`;
    ripple.style.top = `${event.clientY}px`;

    root.appendChild(ripple);

    setTimeout(() => ripple.remove(), 300);

  }, { passive: true, capture: true });

  document.addEventListener("keydown", event => {
    if (!event.isTrusted) return;

    setLabel("AI · typing");

  }, { passive: true, capture: true });

})();
