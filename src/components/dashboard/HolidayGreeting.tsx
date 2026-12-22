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
  const [date, setDate] = useState(() => hessenDate());
  useEffect(() => {
    const refresh = () => setDate(hessenDate());
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const message = holidayMessage(date, district);
  if (!message) return null;
  return (
    <aside className="card mb-6 flex items-center gap-4 !py-3 !px-4">
      {message.winter ? <SnowGlobe christmas={date.slice(5, 7) === '12' && date.slice(8) <= '26'} /> :
        <HolidayScene key={message.scene} name={message.scene} />}
      <div>
        <h2 className="item-title">{message.title}</h2>
        <p className="text-sm text-surface-600 dark:text-surface-300">{message.detail}</p>
      </div>
    </aside>
  );
}
