// src/lib/layoutConfig.js

export const LAYOUT_SLOTS = [
  { id: "top-left", label: "Top Left" },
  { id: "top-center", label: "Top Center" },
  { id: "top-right", label: "Top Right" },
  { id: "bottom-left", label: "Bottom Left" },
  { id: "bottom-center", label: "Bottom Center" },
  { id: "bottom-right", label: "Bottom Right" },
  { id: "hidden", label: "Hidden" },
];

export const VALID_LAYOUT_SLOT_IDS = new Set(LAYOUT_SLOTS.map((s) => s.id));

export const LAYOUT_ITEMS = [
  {
    key: "logo",
    label: "Logo Emblem",
    desc: "Circular leather brand logo",
    shortLabel: "Logo",
    defaultSlot: "top-left",
  },
  {
    key: "brand",
    label: "Handmade Best Seller",
    desc: "Cinzel brand wordmark",
    shortLabel: "Brand Title",
    defaultSlot: "top-center",
  },
  {
    key: "policies",
    label: "Policies Menu",
    desc: "Shipping, Returns & Privacy",
    shortLabel: "Policies",
    defaultSlot: "top-right",
  },
  {
    key: "customerActions",
    label: "Chat / Account / Cart",
    desc: "Chat with us, Account & Cart buttons",
    shortLabel: "Chat · Account · Cart",
    defaultSlot: "bottom-left",
  },
  {
    key: "categoryBar",
    label: "Category & Control Bar",
    desc: "Zoom, categories & product actions",
    shortLabel: "Category Bar",
    defaultSlot: "bottom-center",
  },
  {
    key: "storeNav",
    label: "Store Navigation",
    desc: "Collections, Contact & Wholesale 50%",
    shortLabel: "Collections · Contact",
    defaultSlot: "bottom-right",
  },
];

export const DEFAULT_LAYOUT = LAYOUT_ITEMS.reduce((acc, item) => {
  acc[item.key] = item.defaultSlot;
  return acc;
}, {});

export function sanitizeLayout(raw) {
  const result = { ...DEFAULT_LAYOUT };
  if (!raw || typeof raw !== "object") return result;
  for (const item of LAYOUT_ITEMS) {
    const val = raw[item.key];
    if (typeof val === "string" && VALID_LAYOUT_SLOT_IDS.has(val)) {
      result[item.key] = val;
    }
  }
  return result;
}

export function parseSlot(slot, fallback = "bottom-center") {
  const safe = VALID_LAYOUT_SLOT_IDS.has(slot) ? slot : fallback;
  if (safe === "hidden") {
    return { slot: "hidden", edge: "hidden", align: "hidden", hidden: true };
  }
  const [edge, align] = safe.split("-");
  return { slot: safe, edge, align, hidden: false };
}

// Shared fixed slot CSS classes rendered once in ShoeGrid.jsx
export const SLOT_POSITION_CSS = `
  .hbs-slot {
    position: fixed;
    z-index: 110;
    display: flex;
    align-items: center;
    pointer-events: auto;
  }
  .hbs-slot-top-left {
    top: var(--hbs-top-bar-offset, 28px);
    left: 24px;
    height: 70px;
  }
  .hbs-slot-top-center {
    top: var(--hbs-top-bar-offset, 28px);
    left: 50%;
    transform: translateX(-50%);
    height: 70px;
    justify-content: center;
  }
  .hbs-slot-top-right {
    top: var(--hbs-top-bar-offset, 28px);
    right: 24px;
    height: 70px;
  }
  .hbs-slot-bottom-left {
    bottom: 0;
    left: 24px;
    height: 62px;
  }
  .hbs-slot-bottom-center {
    bottom: 0;
    left: 50%;
    transform: translateX(-50%);
    height: 62px;
    justify-content: center;
  }
  .hbs-slot-bottom-right {
    bottom: 0;
    right: 24px;
    height: 62px;
  }
  @media (max-width: 1160px) {
    .hbs-slot-top-left,
    .hbs-slot-bottom-left {
      left: 14px;
    }
    .hbs-slot-top-right,
    .hbs-slot-bottom-right {
      right: 14px;
    }
  }
  @media (max-width: 768px) {
    .hbs-slot-top-left,
    .hbs-slot-top-center,
    .hbs-slot-top-right {
      height: 62px;
    }
    .hbs-slot-bottom-left,
    .hbs-slot-bottom-center,
    .hbs-slot-bottom-right {
      height: 56px;
    }
  }
`;

export const DEFAULT_BUTTON_COLORS = {
  btnBg: "#ffffff",
  btnText: "#222222",
  btnBorder: "#dcdcdc",
  btnHoverBg: "#2c1a0e",
  btnHoverText: "#ffffff",
  accentBg: "#3b2314",
  accentText: "#f8f3ed",
  navText: "#111111",
};

export const BUTTON_COLOR_FIELDS = [
  { key: "btnBg", label: "Standard Button Background", desc: "Policies, Chat, Account & menu buttons" },
  { key: "btnText", label: "Standard Button Text", desc: "Text and icons on standard buttons" },
  { key: "btnBorder", label: "Standard Button Border", desc: "Outline border color" },
  { key: "btnHoverBg", label: "Button Hover Background", desc: "Fill color on hover/active" },
  { key: "btnHoverText", label: "Button Hover Text", desc: "Text/icon color on hover/active" },
  { key: "accentBg", label: "Accent Button Background", desc: "Cart & Wholesale Unlock buttons" },
  { key: "accentText", label: "Accent Button Text", desc: "Text/icons on accent buttons" },
  { key: "navText", label: "Nav Links Text", desc: "Collections, Contact & Wholesale 50%" },
];

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function sanitizeButtonColors(raw) {
  const result = { ...DEFAULT_BUTTON_COLORS };
  if (!raw || typeof raw !== "object") return result;
  for (const field of BUTTON_COLOR_FIELDS) {
    const val = String(raw[field.key] || "").trim();
    if (HEX_COLOR_RE.test(val)) {
      result[field.key] = val;
    }
  }
  return result;
}

export function buildButtonColorCss(raw) {
  const c = sanitizeButtonColors(raw);
  return `
    :root {
      --hbs-btn-bg: ${c.btnBg};
      --hbs-btn-text: ${c.btnText};
      --hbs-btn-border: ${c.btnBorder};
      --hbs-btn-hover-bg: ${c.btnHoverBg};
      --hbs-btn-hover-text: ${c.btnHoverText};
      --hbs-accent-bg: ${c.accentBg};
      --hbs-accent-text: ${c.accentText};
      --hbs-nav-text: ${c.navText};
    }
    html[data-theme="dark"] {
      --hbs-accent-bg: ${c.accentBg};
      --hbs-accent-text: ${c.accentText};
    }
  `;
}

