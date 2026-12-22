import { useAuth } from '../../contexts/AuthContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useCachedResource } from '../../hooks/useCachedResource';
import { timetableAPI } from '../../services/api';
import { breakStatus } from '../../utils/breakStart';
import { upcomingBreak } from '../../utils/hessenHolidays';
import { HolidayScene } from '../shared/HolidayScene';
import { useEffect, useState } from 'react';
import { useSchoolDistrict } from '../../hooks/useSchoolDistrict';
import { hessenDate, holidayMessage } from '../../utils/hessenHolidays';
import './HolidayGreeting.css';

export function SnowGlobe({ christmas }: { christmas: boolean }) {
  const [shake, setShake] = useState(0);
  return (
    <button type="button" className="snow-globe shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-primary-500"
      aria-label="Schneekugel schütteln" title="Schneekugel schütteln" onClick={() => setShake(n => n + 1)}>
      <span key={shake} aria-hidden="true" className={shake ? 'snowfall' : ''}>
        <i className="fa-solid fa-tree" />
        <i className="fa-solid fa-tree" />
        {christmas && <i className="fa-solid fa-star" />}
        {Array.from({ length: 22 }, (_, i) => (
          <b key={i} style={{ left: (i * 37 + shake * 11) % 97 + '%', top: (i * 19 + shake * 7) % 92 + '%',
            animationDelay: (i % 7) * 55 + 'ms' }} />
        ))}
      </span>
    </button>
  );
}

export default function HolidayGreeting() {
  const district = useSchoolDistrict();
  const [now, setNow] = useState(() => new Date());
  const date = hessenDate(now);
  const { token } = useAuth();
  const { preferences } = usePreferences();
  const lastDay = upcomingBreak(date, district)?.date;
  const { data } = useCachedResource(
    JSON.stringify(['timetable', 'rolling', 'personal', undefined, preferences.vertretungsplan.class_override, true, date]),
    async (signal, refresh) => {
      const response = await timetableAPI.getResolvedTimetable(token!, {
        view_mode: 'rolling', plan_mode: 'personal', show_substitutions: true, refresh,
      }, signal);
      if (!response.success) throw new Error(response.message || 'Stundenplan nicht verfügbar');
      return response;
    },
    !!lastDay && lastDay >= date && Date.parse(lastDay) - Date.parse(date) <= 6 * 86400000,
  );
  const status = breakStatus(now, district, data, preferences.timetable.pre_break_dismissal);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      setNow(new Date());
      timer = window.setTimeout(refresh, 60000 - Date.now() % 60000);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const message = holidayMessage(date, district, status?.started ? status.start : undefined);
  if (!message) return null;
  return (
    <aside className="card mb-6 flex items-center gap-4 !py-3 !px-4">
      {message.winter ? <SnowGlobe christmas={date.slice(5, 7) === '12' && date.slice(8) <= '26'} /> :
        <HolidayScene key={message.scene} name={message.scene} />}
      <div>
        <h2 className="item-title">{status?.name === message.scene && status.title ? status.title : message.title}</h2>
        <p className="text-sm text-surface-600 dark:text-surface-300">{message.detail}</p>
      </div>
    </aside>
  );
}
