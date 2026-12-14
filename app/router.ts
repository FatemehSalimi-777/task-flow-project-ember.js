import EmberRouter from '@embroider/router';
import config from 'taskflow/config/environment';

export default class Router extends EmberRouter {
  location = config.locationType;
  rootURL = config.rootURL;
}

Router.map(function () {
  this.route('projects');

  this.route('project-details', {
    path: '/projects/:project_id',
  });
  this.route('tasks');
  this.route('task-details', {
    path: '/tasks/:task_id',
  });
  this.route('notifications');
  this.route('settings');
  this.route('kanban');
  this.route('calendar');
  this.route('team');
  this.route('team-details', {
    path: '/team/:team_id',
  });
  this.route('reports');
  this.route('ui-kit');
  this.route('login');
  this.route('forbidden');
});
