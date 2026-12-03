import ThemeSettings from "../components/ThemeSettings.jsx";

function Appearance() {
  return (
    <div className="mx-auto max-w-xl">
      <div
        className="rounded-2xl p-5 sm:p-6"
        style={{ background: "var(--surface)", border: "1px solid var(--line)", color: "var(--ink)" }}
      >
        <ThemeSettings />
      </div>
    </div>
  );
}

export default Appearance;