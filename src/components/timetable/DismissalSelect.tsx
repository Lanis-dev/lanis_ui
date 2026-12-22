import { usePreferences } from '../../contexts/PreferencesContext';
import { Select, SelectOption } from '../ui/Select';

export function DismissalSelect({ settings = false }: { settings?: boolean }) {
  const { preferences, updatePreferences } = usePreferences();
  return (
    <Select id="pre-break-dismissal" aria-label="Schulschluss vor den Ferien" className="mt-2 sm:max-w-sm"
      value={preferences.timetable.pre_break_dismissal ?? ''}
      onValueChange={value => void updatePreferences({ timetable: { pre_break_dismissal: value ? Number(value) : null } })}>
      <SelectOption value="">{settings ? 'Nicht festgelegt' : 'Letzte Stunde auswählen'}</SelectOption>
      {Array.from({ length: 12 }, (_, i) => (
        <SelectOption key={i} value={i + 1}>Nach der {i + 1}. Stunde</SelectOption>
      ))}
    </Select>
  );
}
