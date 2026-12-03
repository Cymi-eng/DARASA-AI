import { Check, RotateCcw } from "lucide-react";
import { useEffect } from "react";

import {
  FONTS,
  MODES,
  PALETTES,
  TEXT_SIZES,
  ensureFont,
  useTheme,
} from "../context/ThemeContext.jsx";

/* Self-contained: relies only on the theme variables, so it works inside
   the header popover and on any Settings page. */

function Group({ title, hint, children }) {
  return (
    <div className="mt-5 first:mt-0">
      <p className="text-sm font-bold">{title}</p>
      {hint && (
        <p className="text-xs" style={{ color: "var(--mute)" }}>
          {hint}
        </p>
      )}
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex gap-1 rounded-xl p-1"
      style={{ background: "var(--track)" }}
    >
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.id)}
            className="flex-1 rounded-lg px-2 py-2 text-sm font-semibold transition"
            style={{
              background: selected ? "var(--surface)" : "transparent",
              color: selected ? "var(--ink)" : "var(--mute)",
              boxShadow: selected ? "0 1px 2px rgba(0,0,0,.14)" : "none",
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function ThemeSettings({ compact = false }) {
  const {
    theme,
    resolvedMode,
    setPalette,
    setMode,
    setTextSize,
    setFont,
    reset,
  } = useTheme();

  // Load every font once so the previews below render in their own typeface.
  useEffect(() => {
    FONTS.forEach(ensureFont);
  }, []);

  return (
    <div>
      {!compact && (
        <div className="mb-6">
          <h2 className="text-xl font-bold">Appearance</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--mute)" }}>
            Choose how your workspace looks. Your choice is saved on this device.
          </p>
        </div>
      )}

      {compact && <h2 className="mb-4 text-base font-bold">Appearance</h2>}

      <Group title="Colour">
        <div role="radiogroup" aria-label="Colour theme" className="grid grid-cols-2 gap-2">
          {PALETTES.map((palette) => {
            const selected = palette.id === theme.palette;
            const swatch = palette[resolvedMode];

            return (
              <button
                key={palette.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPalette(palette.id)}
                className="relative rounded-xl p-3 text-left transition"
                style={{
                  background: "var(--surface)",
                  border: `2px solid ${selected ? "var(--p)" : "var(--line)"}`,
                }}
              >
                <span className="flex gap-1.5">
                  {[swatch.p, swatch.a, swatch.r].map((color, index) => (
                    <span
                      key={index}
                      className="h-5 w-5 rounded-full"
                      style={{ background: color }}
                    />
                  ))}
                </span>
                <span className="mt-2 block text-sm font-semibold">{palette.label}</span>
                <span className="block text-xs" style={{ color: "var(--mute)" }}>
                  {palette.description}
                </span>

                {selected && (
                  <span
                    className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-white"
                    style={{ background: "var(--p)" }}
                  >
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Group>

      <Group title="Light or dark">
        <Segmented label="Light or dark" options={MODES} value={theme.mode} onChange={setMode} />
      </Group>

      <Group title="Text size" hint="Makes text and spacing larger across the workspace.">
        <Segmented
          label="Text size"
          options={TEXT_SIZES}
          value={theme.textSize}
          onChange={setTextSize}
        />
      </Group>

      <Group title="Font">
        <div role="radiogroup" aria-label="Font" className="space-y-2">
          {FONTS.map((font) => {
            const selected = font.id === theme.font;

            return (
              <button
                key={font.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setFont(font.id)}
                className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition"
                style={{
                  background: "var(--surface)",
                  border: `2px solid ${selected ? "var(--p)" : "var(--line)"}`,
                }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg font-bold"
                  style={{ background: "var(--p-soft)", color: "var(--p-ink)", fontFamily: font.display }}
                >
                  Aa
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{font.label}</span>
                  <span className="block text-xs" style={{ color: "var(--mute)" }}>
                    {font.description}
                  </span>
                </span>
                {selected && <Check size={18} style={{ color: "var(--p-ink)" }} />}
              </button>
            );
          })}
        </div>
      </Group>

      <button
        type="button"
        onClick={reset}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition"
        style={{ border: "1px solid var(--line)", background: "var(--surface)" }}
      >
        <RotateCcw size={15} />
        Reset to default
      </button>
    </div>
  );
}

export default ThemeSettings;