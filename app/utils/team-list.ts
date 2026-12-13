import type { Team, User, Project } from 'taskflow/types/entities';

import type { TeamListItem } from 'taskflow/types/teams';

export function buildTeamList(
  teams: readonly Team[],
  users: readonly User[],
  projects: readonly Project[],
): TeamListItem[] {
  const usersById = new Map(users.map((user) => [user.id, user]));

  return teams.map((team) => {
    const members: User[] = [];

    let missingMemberCount = 0;

    for (const memberId of new Set(team.memberIds)) {
      const member = usersById.get(memberId);

      if (member) {
        members.push(member);
      } else {
        missingMemberCount += 1;
      }
    }

    return {
      team,
      leader: usersById.get(team.leaderId) ?? null,
      members,
      projects: projects.filter((project) => project.teamId === team.id),
      missingMemberCount,
    };
  });
}
