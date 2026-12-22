import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { schoolListAPI } from '../services/api';
import { isDemoRoute } from '../utils/demoMode';

export function useSchoolDistrict() {
  const schoolId = useAuth().user?.school_id;
  const [match, setMatch] = useState<{ schoolId: string; district?: string }>();
  useEffect(() => {
    if (!schoolId || isDemoRoute()) return;
    const controller = new AbortController();
    schoolListAPI.getAllSchools(controller.signal).then(({ districts }) => {
      const district = districts.find(d => d.schools.some(s => s.id === String(schoolId)));
      if (!controller.signal.aborted) setMatch({ schoolId, district: district?.id });
    }).catch(() => { /* Keep statewide dates available offline. */ });
    return () => controller.abort();
  }, [schoolId]);
  return match?.schoolId === schoolId ? match?.district : undefined;
}
