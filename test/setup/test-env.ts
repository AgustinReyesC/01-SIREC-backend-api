import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * Configuración de las pruebas de integración. Se puede cambiar con
 * variables TEST_DB_* y SIREC_INFRA_DIR; los valores por defecto coinciden
 * con docker-compose.test.yml.
 */
export const testEnv = {
  dbHost: process.env.TEST_DB_HOST ?? 'localhost',
  dbPort: Number(process.env.TEST_DB_PORT ?? 5433),
  dbUser: process.env.TEST_DB_USERNAME ?? 'sirec_test',
  dbPassword: process.env.TEST_DB_PASSWORD ?? 'sirec_test',
  dbName: process.env.TEST_DB_NAME ?? 'sirec_test',
  /** Carpeta liquibase del repo 00-SIREC-infraestructure (rama con 010/011). */
  infraLiquibaseDir: resolve(
    process.env.SIREC_INFRA_DIR ??
      join(
        __dirname,
        '..',
        '..',
        '..',
        '00-SIREC-infraestructure',
        'liquibase',
      ),
  ),
  jwtSecret: 'sirec-e2e-secret',
  storageDir: join(tmpdir(), 'sirec-e2e-uploads'),
};
