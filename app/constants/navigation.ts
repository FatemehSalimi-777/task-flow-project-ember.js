import type { IconName } from 'taskflow/constants/icons';

export interface NavigationItem {
  label: string;
  route: string;
  icon: IconName;
}

export const MAIN_NAVIGATION: readonly NavigationItem[] = [
  {
    label: 'nav.dashboard',
    route: 'index',
    icon: 'layout-dashboard',
  },
  {
    label: 'nav.projects',
    route: 'projects',
    icon: 'folder',
  },
  {
    label: 'nav.tasks',
    route: 'tasks',
    icon: 'list-checks',
  },
  {
    label: 'nav.kanban',
    route: 'kanban',
    icon: 'layout-dashboard',
  },
  {
    label: 'nav.team',
    route: 'team',
    icon: 'user',
  },
  {
    label: 'nav.notifications',
    route: 'notifications',
    icon: 'bell',
  },
  {
    label: 'nav.calendar',
    route: 'calendar',
    icon: 'calendar',
  },
  {
    label: 'nav.reports',
    route: 'reports',
    icon: 'chart-bar',
  },
];

export const SECONDARY_NAVIGATION: readonly NavigationItem[] = [
  {
    label: 'nav.settings',
    route: 'settings',
    icon: 'settings',
  },
  {
    label: 'nav.ui-kit',
    route: 'ui-kit',
    icon: 'info',
  },
];
