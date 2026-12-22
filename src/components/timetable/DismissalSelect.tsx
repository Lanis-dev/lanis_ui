import { usePreferences } from '../../contexts/PreferencesContext';
import { Select, SelectOption } from '../ui/Select';

export function DismissalSelect({ settings = false }: { settings?: boolean }) {
  const { preferences, updatePreferences } = usePreferences();
  const save = (period: number | null) => void updatePreferences({ timetable: { pre_break_dismissal: period } });
  const periods = Array.from({ length: 12 }, (_, i) => i + 1).filter(period => period !== 3);
  const options = periods.map(period => (
    <SelectOption key={period} value={period}>Nach der {period}. Stunde</SelectOption>
  ));

  if (!settings) {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => save(3)}>Nach der 3. Stunde</button>
        <Select id="pre-break-dismissal" aria-label="Andere Stunde auswählen" className="sm:!w-auto"
          value="" onValueChange={value => { if (value) save(Number(value)); }}>
          <SelectOption value="" disabled>Andere Stunde</SelectOption>
          {options}
        </Select>
        <button type="button" className="btn btn-secondary" onClick={() => save(0)}>Keine Verkürzung</button>
      </div>
    );
  }

  return (
    <Select id="pre-break-dismissal" aria-label="Schulschluss vor den Ferien" className="mt-2 sm:max-w-sm"
      value={preferences.timetable.pre_break_dismissal ?? ''}
      onValueChange={value => save(value === '' ? null : Number(value))}>
      <SelectOption value="">Nicht festgelegt</SelectOption>
      <SelectOption value={0}>Keine Verkürzung</SelectOption>
      <SelectOption value={3}>Nach der 3. Stunde</SelectOption>
      {options}
    </Select>
  );
}
