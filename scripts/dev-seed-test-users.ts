/**
 * SOLO DESARROLLO. Crea (o reutiliza) usuarios de prueba en la BD del .env
 * para entrar con el login real (POST /auth/login). Todos usan la misma
 * contraseña, que se imprime al final.
 *
 * Uso: npm run dev:seed-users
 */
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { Client } from 'pg';

const TEST_PASSWORD = 'Prueba123!';

type RoleName = 'author' | 'reviewer' | 'administrator';

/** Tabla de perfil que corresponde a cada rol. */
const PROFILE_TABLE: Record<RoleName, string> = {
  author: 'author',
  reviewer: 'reviewer',
  administrator: 'administrator',
};

interface TestUser {
  mail: string;
  name: string;
  roles: RoleName[];
}

const TEST_USERS: TestUser[] = [
  { mail: 'autor.prueba@sirec.dev', name: 'Autor', roles: ['author'] },
  { mail: 'revisor.prueba@sirec.dev', name: 'Revisor', roles: ['reviewer'] },
  { mail: 'admin.prueba@sirec.dev', name: 'Admin', roles: ['administrator'] },
  {
    mail: 'autor.revisor.prueba@sirec.dev',
    name: 'Autor y revisor',
    roles: ['author', 'reviewer'],
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Este script es solo para desarrollo.');
  }
  const client = new Client({
    host: required('DB_HOST'),
    port: Number(required('DB_PORT')),
    user: required('DB_USERNAME'),
    password: required('DB_PASSWORD'),
    database: required('DB_NAME'),
  });
  await client.connect();

  try {
    const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
    for (const user of TEST_USERS) {
      await client.query('BEGIN');
      const uid = await upsertUser(client, user, passwordHash);
      for (const role of user.roles) {
        await assignRole(client, uid, role);
        await insertProfile(client, uid, role, user.name);
      }
      await client.query('COMMIT');
      console.log(`✔ ${user.mail} (uid ${uid}): ${user.roles.join(', ')}`);
    }
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }

  console.log(`\nContraseña de todos los usuarios de prueba: ${TEST_PASSWORD}`);
}

async function upsertUser(
  client: Client,
  user: TestUser,
  passwordHash: string,
) {
  const { rows } = await client.query<{ uid: number }>(
    `INSERT INTO users (mail, name, last_name, password_hash)
     VALUES ($1, $2, 'Prueba', $3)
     ON CONFLICT (mail) DO UPDATE
       SET is_active = true, password_hash = EXCLUDED.password_hash
     RETURNING uid`,
    [user.mail, user.name, passwordHash],
  );
  return rows[0].uid;
}

async function assignRole(client: Client, uid: number, role: RoleName) {
  const { rowCount } = await client.query(
    `INSERT INTO user_roles (uid, role_id)
     SELECT $1, id FROM roles WHERE name = $2
     ON CONFLICT DO NOTHING`,
    [uid, role],
  );
  const { rows } = await client.query(`SELECT 1 FROM roles WHERE name = $1`, [
    role,
  ]);
  if (!rows[0]) {
    throw new Error(
      `No existe el rol "${role}" en la tabla roles. ¿La BD tiene el esquema de la rama ingSoftware?`,
    );
  }
  return rowCount;
}

/** Llena solo las columnas obligatorias que tenga la tabla de perfil. */
async function insertProfile(
  client: Client,
  uid: number,
  role: RoleName,
  name: string,
) {
  const table = PROFILE_TABLE[role];
  const { rows } = await client.query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1`,
    [table],
  );
  const columns = new Set(rows.map((row) => row.column_name));
  const values: Record<string, unknown> = { uid };
  if (columns.has('name')) values.name = name;
  if (columns.has('last_name')) values.last_name = 'Prueba';
  if (columns.has('institution'))
    values.institution = 'Instituto Tecnológico de La Laguna';

  const names = Object.keys(values);
  await client.query(
    `INSERT INTO ${table} (${names.join(', ')})
     VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')})
     ON CONFLICT (uid) DO NOTHING`,
    Object.values(values),
  );
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable ${name} en el .env`);
  return value;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
