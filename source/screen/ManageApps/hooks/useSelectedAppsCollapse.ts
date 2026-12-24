import { useCallback, useState } from 'react';

import type { ManageApp } from '@/domain/types';

/**
 * Retains the last selected apps while the accordion closes so chips do not
 * vanish before the height animation finishes.
 */
export const useSelectedAppsCollapse = (apps: ManageApp[]) => {
  const isExpanded = apps.length > 0;
  const [retainedApps, setRetainedApps] = useState(apps);
  const visibleApps = isExpanded ? apps : retainedApps;
  const showContent = visibleApps.length > 0;

  if (isExpanded && retainedApps !== apps) {
    setRetainedApps(apps);
  }

  const handleCollapseEnd = useCallback(() => {
    setRetainedApps([]);
  }, []);

  return { visibleApps, showContent, isExpanded, handleCollapseEnd };
};
