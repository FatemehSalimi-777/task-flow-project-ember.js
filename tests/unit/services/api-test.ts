import { module, test } from 'qunit';
import { setupTest } from 'taskflow/tests/helpers';

import { RequestManager } from '@warp-drive/core';
import type { RequestContext } from '@warp-drive/core/types/request';

import { ApiError } from 'taskflow/services/api';

module('Unit | Service | api', function (hooks) {
  setupTest(hooks);

  test('it is registered', function (assert) {
    const api = this.owner.lookup('service:api');

    assert.ok(api);
  });

  test('it fetches a resource collection', async function (assert) {
    const api = this.owner.lookup('service:api');

    api.requestManager = new RequestManager().use([
      {
        request<T>(context: RequestContext): Promise<T> {
          assert.true(context.request.url?.endsWith('/projects'));

          assert.strictEqual(context.request.method, 'GET');

          return Promise.resolve([
            {
              id: 'p-1',
              name: 'TaskFlow',
            },
          ] as T);
        },
      },
    ]);

    const projects = await api.findAll('projects');

    assert.strictEqual(projects.length, 1);
    assert.strictEqual(projects[0]?.name, 'TaskFlow');
  });

  test('it supports query parameters', async function (assert) {
    const api = this.owner.lookup('service:api');

    api.requestManager = new RequestManager().use([
      {
        request<T>(context: RequestContext): Promise<T> {
          const url = new URL(context.request.url ?? '');

          assert.strictEqual(url.searchParams.get('projectId'), 'p-1');

          assert.strictEqual(url.searchParams.get('status'), 'todo');

          return Promise.resolve([] as T);
        },
      },
    ]);

    await api.findAll('tasks', {
      projectId: 'p-1',
      status: 'todo',
    });
  });

  test('it fetches a single record', async function (assert) {
    const api = this.owner.lookup('service:api');

    api.requestManager = new RequestManager().use([
      {
        request<T>(context: RequestContext): Promise<T> {
          assert.true(context.request.url?.endsWith('/tasks/t-1'));

          return Promise.resolve({
            id: 't-1',
            title: 'Configure application',
          } as T);
        },
      },
    ]);

    const task = await api.findRecord('tasks', 't-1');

    assert.strictEqual(task.id, 't-1');
  });

  test('it uses PATCH for updates', async function (assert) {
    const api = this.owner.lookup('service:api');

    api.requestManager = new RequestManager().use([
      {
        request<T>(context: RequestContext): Promise<T> {
          assert.strictEqual(context.request.method, 'PATCH');

          assert.strictEqual(context.request.body, '{"status":"completed"}');

          return Promise.resolve({
            id: 't-1',
            status: 'completed',
          } as T);
        },
      },
    ]);

    const task = await api.updateRecord('tasks', 't-1', {
      status: 'completed',
    });

    assert.strictEqual(task.status, 'completed');
  });

  test('it wraps failed requests in ApiError', async function (assert) {
    const api = this.owner.lookup('service:api');

    api.requestManager = new RequestManager().use([
      {
        request<T>(): Promise<T> {
          return Promise.reject(new Error('Network failure'));
        },
      },
    ]);

    await assert.rejects(api.findAll('projects'), ApiError);
  });
});
