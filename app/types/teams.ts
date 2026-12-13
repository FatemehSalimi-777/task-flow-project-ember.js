import type { Team, User, Project } from 'taskflow/types/entities';

export interface TeamListItem {
  team: Team;
  leader: User | null;
  members: User[];
  projects: Project[];
  missingMemberCount: number;
}

export interface TeamsModel {
  teams: TeamListItem[];
  users: User[];
  projects: Project[];
}
