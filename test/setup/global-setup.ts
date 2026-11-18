import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { testEnv } from './test-env';

/**
 * Crea desde cero el esquema de SIREC en la BD de pruebas aplicando, en
 * orden, los changesets de Liquibase del repo de infraestructura. Así las
 * pruebas usan exactamente las mismas tablas, tipos, triggers e índices.
 */
export default async function globalSetup(): Promise<void> {
  if (!testEnv.dbName.endsWith('_test')) {
    throw new Error(
      `Por seguridad, la BD de pruebas debe terminar en "_test" (es "${testEnv.dbName}").`,
    );
  }

  const client = new Client({
    host: testEnv.dbHost,
    port: testEnv.dbPort,
    user: testEnv.dbUser,
    password: testEnv.dbPassword,
    database: testEnv.dbName,
  });

  try {
    await client.connect();
  } catch (error) {
    throw new Error(
      `No hay conexión con PostgreSQL de pruebas en ${testEnv.dbHost}:${testEnv.dbPort}. ` +
        'Levántalo con: docker compose -f docker-compose.test.yml up -d\n' +
        String(error),
    );
  }

  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    for (const changeset of readChangesets(testEnv.infraLiquibaseDir)) {
      try {
        await client.query(changeset.sql);
      } catch (error) {
        throw new Error(`Falló el changeset ${changeset.id}: ${String(error)}`);
      }
    }
  } finally {
    await client.end();
  }
}

interface Changeset {
  id: string;
  sql: string;
}

/** Lee changelog-master.xml y separa cada archivo .sql por "--changeset". */
function readChangesets(liquibaseDir: string): Changeset[] {
  const master = readFileSync(
    join(liquibaseDir, 'changelog', 'changelog-master.xml'),
    'utf8',
  );
  const files = [...master.matchAll(/<include\s+file="([^"]+)"/g)].map(
    (match) => match[1],
  );

  return files.flatMap((file) => {
    const content = readFileSync(join(liquibaseDir, file), 'utf8');
    return content
      .split(/^--changeset\s+/m)
      .slice(1)
      .map((block) => {
        const [header, ...body] = block.split(/\r?\n/);
        return { id: `${file} ${header.split(' ')[0]}`, sql: body.join('\n') };
      })
      .filter((changeset) => changeset.sql.trim() !== '');
  });
}
