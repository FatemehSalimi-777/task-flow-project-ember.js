/* eslint-disable warp-drive/no-external-request-patterns -- Standalone HTTP API tests outside Ember. */
/* eslint-disable n/no-unsupported-features/node-builtins -- Native fetch is available in the supported Node.js runtime. */

import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';

import { createApiServer } from './server.mjs';

const seed = {
  teams: [
    { id: 'team-1', name: 'Development' },
    { id: 'team-empty', name: 'Empty Team' },
  ],
  projects: [{ id: 'project-1', name: 'Platform', teamId: 'team-1' }],
};

async function withApi(run) {
  const directory = await mkdtemp(join(tmpdir(), 'taskflow-api-'));

  const databaseFile = join(directory, 'db.json');

  try {
    // Initialize the database before creating the application.
    await writeFile(databaseFile, JSON.stringify(seed), 'utf8');

    const app = createApiServer(databaseFile);

    // Create an actual Node.js HTTP server.
    const server = createServer(app);

    try {
      const ready = once(server, 'listening');

      server.listen(0, '127.0.0.1');

      await ready;

      const address = server.address();

      assert.ok(address && typeof address !== 'string');

      await run(`http://127.0.0.1:${address.port}`);
    } finally {
      if (server.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        });
      }
    }
  } finally {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  }
}

test('blocks deletion of teams with assigned projects', async () => {
  await withApi(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/teams/team-1`, {
      method: 'DELETE',
    });

    assert.equal(response.status, 409);

    const body = await response.json();

    assert.equal(body.code, 'TEAM_HAS_PROJECTS');
    assert.equal(body.projectCount, 1);
    assert.deepEqual(body.projectIds, ['project-1']);

    const teamResponse = await fetch(`${baseUrl}/teams/team-1`);

    assert.equal(teamResponse.status, 200);
  });
});

test('rejects projects with invalid team references', async () => {
  await withApi(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: 'project-invalid',
        teamId: 'missing-team',
      }),
    });

    assert.equal(response.status, 422);

    const body = await response.json();

    assert.equal(body.code, 'INVALID_TEAM_REFERENCE');

    const projectResponse = await fetch(`${baseUrl}/projects/project-invalid`);

    assert.equal(projectResponse.status, 404);
  });
});

test('allows deletion of teams without assigned projects', async () => {
  await withApi(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/teams/team-empty`, {
      method: 'DELETE',
    });

    assert.equal(response.ok, true);

    const teamResponse = await fetch(`${baseUrl}/teams/team-empty`);

    assert.equal(teamResponse.status, 404);
  });
});

test('allows projects with valid team references', async () => {
  await withApi(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: 'project-valid',
        name: 'Valid Project',
        teamId: 'team-empty',
      }),
    });

    assert.equal(response.status, 201);

    const project = await response.json();

    assert.equal(project.id, 'project-valid');
    assert.equal(project.teamId, 'team-empty');
  });
});
