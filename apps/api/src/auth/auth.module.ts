import { Global, Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import { createDatabase, type Database, type DatabaseConnection } from "@kinetiq/db";
import { createAuth, type Auth } from "./auth.js";
import { readAuthEnv } from "./auth-env.js";

/** Token tiêm phụ thuộc cho instance Better Auth. */
export const AUTH = Symbol("AUTH");
/** Token tiêm phụ thuộc cho kết nối Drizzle (role kinetiq_app). */
export const DATABASE = Symbol("DATABASE");
const DATABASE_POOL = Symbol("DATABASE_POOL");

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_POOL,
      useFactory: () => createDatabase(readAuthEnv().databaseUrl),
    },
    {
      provide: DATABASE,
      inject: [DATABASE_POOL],
      useFactory: (conn: DatabaseConnection) => conn.db,
    },
    {
      provide: AUTH,
      inject: [DATABASE],
      useFactory: (db: Database): Auth => createAuth(readAuthEnv(), db),
    },
  ],
  exports: [AUTH, DATABASE],
})
export class AuthModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE_POOL) private readonly conn: DatabaseConnection) {}

  async onApplicationShutdown(): Promise<void> {
    await this.conn.pool.end();
  }
}
