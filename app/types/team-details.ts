import type { TeamListItem } from 'taskflow/types/teams';

export interface TeamDetailsModel {
  details: TeamListItem | null;
  errorKey: string;
}
