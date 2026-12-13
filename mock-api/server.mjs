import jsonServer from 'json-server';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const databasePath = join(dirname(fileURLToPath(import.meta.url)), 'db.json');

export function createApiServer(databaseFile = databasePath) {
  const server = jsonServer.create();
  const router = jsonServer.router(databaseFile);

  server.use(jsonServer.defaults());
  server.use(jsonServer.bodyParser);

  server.use((req, res, next) => {
    // Prevent deleting teams referenced by projects.
    const teamMatch = req.path.match(/^\/teams\/([^/]+)\/?$/);

    if (req.method === 'DELETE' && teamMatch) {
      const teamId = decodeURIComponent(teamMatch[1]);

      const relatedProjects = router.db
        .get('projects')
        .value()
        .filter((project) => project.teamId === teamId);

      if (relatedProjects.length > 0) {
        return res.status(409).json({
          code: 'TEAM_HAS_PROJECTS',
          message: 'Cannot delete a team with assigned projects.',
          projectCount: relatedProjects.length,
          projectIds: relatedProjects.map((project) => project.id),
        });
      }
    }

    // Prevent creating or updating projects with invalid team references.
    const isProjectRoute = /^\/projects(?:\/[^/]+)?\/?$/.test(req.path);

    if (isProjectRoute && ['POST', 'PUT', 'PATCH'].includes(req.method)) {
      const body = req.body ?? {};

      const shouldValidateTeam =
        req.method !== 'PATCH' || Object.hasOwn(body, 'teamId');

      if (shouldValidateTeam) {
        const teamId = body.teamId;

        const teamExists =
          typeof teamId === 'string' &&
          router.db
            .get('teams')
            .value()
            .some((team) => team.id === teamId);

        if (!teamExists) {
          return res.status(422).json({
            code: 'INVALID_TEAM_REFERENCE',
            message: 'The referenced team does not exist.',
          });
        }
      }
    }

    next();
  });

  server.use(router);

  return server;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const host = '127.0.0.1';
  const port = Number(process.env.API_PORT ?? 3001);

  const server = createApiServer();

  server.listen(port, host, () => {
    console.log(`TaskFlow API running at http://${host}:${port}`);
  });
}
