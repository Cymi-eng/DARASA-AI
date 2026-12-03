import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

/* =======================================================
   THEME OPTIONS
   People can only pick from these lists. Anything else
   (including old or tampered saved values) falls back to
   the defaults, so the UI always stays within the system.
======================================================= */

// Each palette gives a primary (p), accent (a) and a small "alert" colour (r).
// Dark values are tuned so white text stays readable on filled buttons.
export const PALETTES = [
  {
    id: "forest",
    label: "Forest",
    description: "Green with a touch of red",
    light: { p: "#0B5D43", a: "#238052", r: "#E5483B" },
    dark: { p: "#14795A", a: "#2E9466", r: "#F0665A" },
  },
  {
    id: "diadem",
    label: "Diadem",
    description: "Red with teal accents",
    light: { p: "#E02B41", a: "#0091AD", r: "#B3142B" },
    dark: { p: "#E02B41", a: "#1AA7C4", r: "#FF7A88" },
  },
  {
    id: "ocean",
    label: "Ocean",
    description: "Calm blue",
    light: { p: "#0F5FA8", a: "#0E8AA6", r: "#E5483B" },
    dark: { p: "#2A73B8", a: "#1A9CBF", r: "#F0665A" },
  },
  {
    id: "plum",
    label: "Plum",
    description: "Deep purple",
    light: { p: "#6A3FA0", a: "#9B4FA3", r: "#E5483B" },
    dark: { p: "#8350C4", a: "#A767B0", r: "#F0665A" },
  },
  {
    id: "sunrise",
    label: "Sunrise",
    description: "Warm amber",
    light: { p: "#B85C00", a: "#D98A00", r: "#D93B3B" },
    dark: { p: "#B85C00", a: "#D98A00", r: "#F0665A" },
  },
];

export const MODES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Match device" },
];

export const TEXT_SIZES = [
  { id: "default", label: "Default", scale: "100%" },
  { id: "large", label: "Large", scale: "112.5%" },
  { id: "xlarge", label: "Extra large", scale: "125%" },
];

const SYSTEM_STACK =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export const FONTS = [
  {
    id: "modern",
    label: "Modern",
    description: "Bricolage Grotesque and Figtree",
    display: `'Bricolage Grotesque', 'Figtree', ${SYSTEM_STACK}`,
    body: `'Figtree', ${SYSTEM_STACK}`,
    href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap",
  },
  {
    id: "readable",
    label: "Easy to read",
    description: "Atkinson Hyperlegible, made for clarity",
    display: `'Atkinson Hyperlegible', ${SYSTEM_STACK}`,
    body: `'Atkinson Hyperlegible', ${SYSTEM_STACK}`,
    href: "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap",
  },
  {
    id: "system",
    label: "Device font",
    description: "Loads instantly and uses no data",
    display: SYSTEM_STACK,
    body: SYSTEM_STACK,
    href: null,
  },
];

export const DEFAULT_THEME = {
  palette: "forest",
  mode: "light",
  textSize: "default",
  font: "modern",
};

/* =======================================================
   STORAGE + HELPERS
======================================================= */

const STYLE_ID = "darasa-theme-vars";

const has = (list, id) => list.some((item) => item.id === id);

function sanitize(raw) {
  return {
    palette: has(PALETTES, raw?.palette) ? raw.palette : DEFAULT_THEME.palette,
    mode: has(MODES, raw?.mode) ? raw.mode : DEFAULT_THEME.mode,
    textSize: has(TEXT_SIZES, raw?.textSize) ? raw.textSize : DEFAULT_THEME.textSize,
    font: has(FONTS, raw?.font) ? raw.font : DEFAULT_THEME.font,
  };
}

function readStored(key) {
  try {
    const value = window.localStorage.getItem(key);
    return value ? sanitize(JSON.parse(value)) : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function writeStored(key, theme) {
  try {
    window.localStorage.setItem(key, JSON.stringify(theme));
  } catch {
    /* storage can be blocked; the theme still applies for this session */
  }
}

function getSystemDark() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function ensureFont(font) {
  if (!font?.href || typeof document === "undefined") return;
  const id = `darasa-font-${font.id}`;
  if (document.getElementById(id)) return;

  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = font.href;
  document.head.appendChild(link);
}

function buildThemeCss(theme, mode) {
  const palette = PALETTES.find((item) => item.id === theme.palette) || PALETTES[0];
  const font = FONTS.find((item) => item.id === theme.font) || FONTS[0];
  const size = TEXT_SIZES.find((item) => item.id === theme.textSize) || TEXT_SIZES[0];
  const colors = palette[mode];
  const dark = mode === "dark";

  return `
:root{
  color-scheme:${mode};
  --p:${colors.p}; --a:${colors.a}; --r:${colors.r};

  --surface:${dark ? "color-mix(in srgb,var(--p) 7%,#111413)" : "#ffffff"};
  --bg:${dark ? "color-mix(in srgb,var(--p) 5%,#0b0d0c)" : "color-mix(in srgb,var(--p) 4%,#f6f7f6)"};
  --ink:${dark ? "#e9efec" : "color-mix(in srgb,var(--p) 30%,#0f1512)"};
  --mute:${dark ? "#9aa8a1" : "color-mix(in srgb,var(--ink) 62%,white)"};
  --line:${dark ? "color-mix(in srgb,var(--p) 12%,#2a302d)" : "color-mix(in srgb,var(--ink) 12%,white)"};
  --track:${dark ? "color-mix(in srgb,#ffffff 10%,var(--surface))" : "color-mix(in srgb,var(--ink) 9%,white)"};

  --p-ink:${dark ? "color-mix(in srgb,var(--p) 50%,white)" : "var(--p)"};
  --a-ink:${dark ? "color-mix(in srgb,var(--a) 50%,white)" : "var(--a)"};
  --p-soft:color-mix(in srgb,var(--p) ${dark ? 18 : 9}%,var(--surface));
  --a-soft:color-mix(in srgb,var(--a) ${dark ? 18 : 10}%,var(--surface));
  --r-soft:color-mix(in srgb,var(--r) ${dark ? 18 : 10}%,var(--surface));

  --tone-good-bg:${dark ? "rgba(110,155,47,.2)" : "#EEF5E8"};
  --tone-good-fg:${dark ? "#B2DB78" : "#4F7A1F"};
  --tone-warn-bg:${dark ? "rgba(224,162,31,.18)" : "#FFF7E4"};
  --tone-warn-fg:${dark ? "#F3C969" : "#946200"};
  --tone-bad-bg:${dark ? "rgba(229,72,59,.2)" : "#FFE9E6"};
  --tone-bad-fg:${dark ? "#FF9A90" : "#C0392B"};

  --font-body:${font.body};
  --font-display:${font.display};
}
html{font-size:${size.scale}}
body{background:var(--bg)}
`;
}

/* =======================================================
   CONTEXT
======================================================= */

export const ThemeContext = createContext(null);

/**
 * storageKey: where the choice is saved in the browser. Give each user their
 * own key (for example `darasa-theme:${user.id}`) so a shared computer keeps
 * every learner's choice separate.
 */
export function ThemeProvider({ children, storageKey = "darasa-theme" }) {
  const [theme, setTheme] = useState(() => readStored(storageKey));
  const [systemDark, setSystemDark] = useState(getSystemDark);

  // A different person signed in: load their saved choice.
  useEffect(() => {
    setTheme(readStored(storageKey));
  }, [storageKey]);

  // Follow the device's light/dark setting when "Match device" is chosen.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event) => setSystemDark(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const resolvedMode =
    theme.mode === "system" ? (systemDark ? "dark" : "light") : theme.mode;

  // Apply before paint so there is no flash of the wrong theme.
  useLayoutEffect(() => {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = buildThemeCss(theme, resolvedMode);
    document.documentElement.dataset.theme = resolvedMode;
    ensureFont(FONTS.find((item) => item.id === theme.font));
  }, [theme, resolvedMode]);

  const update = useCallback(
    (patch) => {
      setTheme((current) => {
        const next = sanitize({ ...current, ...patch });
        writeStored(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  const value = useMemo(
    () => ({
      theme,
      resolvedMode,
      setPalette: (palette) => update({ palette }),
      setMode: (mode) => update({ mode }),
      setTextSize: (textSize) => update({ textSize }),
      setFont: (font) => update({ font }),
      reset: () => update(DEFAULT_THEME),
    }),
    [theme, resolvedMode, update]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside a ThemeProvider.");
  }
  return context;
}