import type { IconName } from 'taskflow/constants/icons';

export interface NavigationItem {
  label: string;
  route: string;
  icon: IconName;
}

export const MAIN_NAVIGATION: readonly NavigationItem[] = [
  {
    label: 'Dashboard',
    route: 'index',
    icon: 'layout-dashboard',
  },
  {
    label: 'Projects',
    route: 'projects',
    icon: 'folder',
  },
  {
    label: 'Tasks',
    route: 'tasks',
    icon: 'list-checks',
  },
  {
    label: 'Kanban Board',
    route: 'kanban',
    icon: 'layout-dashboard',
  },
  {
    label: 'Team',
    route: 'team',
    icon: 'user',
  },
  {
    label: 'Calendar',
    route: 'calendar',
    icon: 'calendar',
  },
  {
    label: 'Reports',
    route: 'reports',
    icon: 'chart-bar',
  },
];

export const SECONDARY_NAVIGATION: readonly NavigationItem[] = [
  {
    label: 'Settings',
    route: 'settings',
    icon: 'settings',
  },
  {
    label: 'UI Kit',
    route: 'ui-kit',
    icon: 'info',
  },
];
