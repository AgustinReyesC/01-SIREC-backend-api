import { testEnv } from './test-env';

// AppModule lee estas variables (ConfigModule no sobrescribe las que ya existen).
process.env.DB_HOST = testEnv.dbHost;
process.env.DB_PORT = String(testEnv.dbPort);
process.env.DB_USERNAME = testEnv.dbUser;
process.env.DB_PASSWORD = testEnv.dbPassword;
process.env.DB_NAME = testEnv.dbName;
process.env.DB_LOGGING = 'false';
process.env.JWT_SECRET = testEnv.jwtSecret;
process.env.FILE_STORAGE_DIR = testEnv.storageDir;
