import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';
import type { TeamsModel } from 'taskflow/types/teams';

import { buildTeamList } from 'taskflow/utils/team-list';

export default class TeamRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(): Promise<TeamsModel | null> {
    try {
      const [teams, users, projects] = await Promise.all([
        this.api.findAll('teams'),
        this.api.findAll('users'),
        this.api.findAll('projects'),
      ]);

      return {
        teams: buildTeamList(teams, users, projects),
        users,
        projects,
      };
    } catch {
      return null;
    }
  }
}
