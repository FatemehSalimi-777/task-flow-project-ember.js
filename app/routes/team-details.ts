import { service } from '@ember/service';

import AuthenticatedRoute from 'taskflow/utils/authenticated-route';

import type ApiService from 'taskflow/services/api';
import type { TeamDetailsModel } from 'taskflow/types/team-details';

import { buildTeamList } from 'taskflow/utils/team-list';

export default class TeamDetailsRoute extends AuthenticatedRoute {
  @service declare api: ApiService;

  override async model(params: { team_id: string }): Promise<TeamDetailsModel> {
    try {
      const teams = await this.api.findAll('teams', {
        id: params.team_id,
      });

      const team = teams.find((item) => item.id === params.team_id);

      if (!team) {
        return {
          details: null,
          errorKey: 'teams.details.not-found',
        };
      }

      const [users, projects] = await Promise.all([
        this.api.findAll('users'),

        this.api.findAll('projects', {
          teamId: team.id,
        }),
      ]);

      const [details] = buildTeamList([team], users, projects);

      return {
        details: details ?? null,
        errorKey: details ? '' : 'teams.details.not-found',
      };
    } catch {
      return {
        details: null,
        errorKey: 'teams.details.load-error',
      };
    }
  }
}
