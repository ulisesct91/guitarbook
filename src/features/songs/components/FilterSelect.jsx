import Icon from '../../../components/ui/Icon.jsx';

/**
 * A filter pill that shows its current value. The native <select> sits
 * invisibly on top of it, so phones keep their own picker and keyboard and
 * screen-reader support come for free.
 *
 * `options` are { value, label }. `active` lights the pill when the filter
 * narrows the list (a sort order is never "active").
 */
export default function FilterSelect({ label, value, options, placeholder, onChange, icon, active = Boolean(value) }) {
  const current = options.find((option) => option.value === value)?.label ?? placeholder;

  return (
    <label className={`filter-pill ${active ? 'filter-pill--active' : ''}`}>
      <span className="visually-hidden">{label}</span>
      {icon && <Icon name={icon} size={15} />}
      <span className="filter-pill__value" aria-hidden="true">
        {current}
      </span>
      <Icon name="down" size={14} />
      <select className="filter-pill__select" value={value} onChange={(event) => onChange(event.target.value)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
