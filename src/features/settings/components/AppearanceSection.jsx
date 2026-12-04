import { PRACTICE_THEMES, THEMES, useAppearanceStore } from '../../../store/appearanceStore.js';

const THEME_OPTIONS = [
  { value: THEMES.LIGHT, label: 'Claro' },
  { value: THEMES.DARK, label: 'Oscuro' },
  { value: THEMES.SYSTEM, label: 'Como el sistema' },
];

const PRACTICE_OPTIONS = [
  { value: PRACTICE_THEMES.DARK, label: 'Oscuro', hint: 'Cansa menos la vista en escenarios y salas con poca luz.' },
  { value: PRACTICE_THEMES.LIGHT, label: 'Claro', hint: 'Mejor con mucha luz o al aire libre.' },
  { value: PRACTICE_THEMES.APP, label: 'Igual que la app', hint: null },
];

function SegmentedChoice({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="segmented">
      <legend className="segmented__legend">{legend}</legend>
      <div className="segmented__options">
        {options.map((option) => (
          <label key={option.value} className="segmented__option">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function AppearanceSection() {
  const { theme, practiceTheme, setTheme, setPracticeTheme } = useAppearanceStore();
  const practiceHint = PRACTICE_OPTIONS.find((option) => option.value === practiceTheme)?.hint;

  return (
    <section className="settings-section" aria-labelledby="appearance-title">
      <h2 id="appearance-title" className="settings-section__title">
        Apariencia
      </h2>
      <SegmentedChoice legend="Tema" name="theme" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
      <SegmentedChoice
        legend="Modo práctica"
        name="practice-theme"
        options={PRACTICE_OPTIONS}
        value={practiceTheme}
        onChange={setPracticeTheme}
      />
      {practiceHint && <p className="settings-section__meta">{practiceHint}</p>}
    </section>
  );
}
