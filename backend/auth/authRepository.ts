import { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { errorContext } from "../config/errorContext";
import { logger } from "../config/logger";
import { AuthenticatedProfile, AuthRepository, CreateSuperAdminInput, StoredUser } from "./auth.types";

interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: "super_admin" | "user";
  status: "active" | "inactive";
  client_id: number | null;
  client_code: string | null;
  client_status: "active" | "inactive" | null;
  reset_permission: "allowed" | "blocked";
}

const SUPER_ADMIN_LOCK_NAME = "curovox:super-admin-creation";
const LOCK_TIMEOUT_SECONDS = 10;

const toStoredUser = (row: UserRow): StoredUser => ({
  id: row.id,
  name: row.name,
  email: row.email,
  passwordHash: row.password_hash,
  role: row.role,
  status: row.status,
  clientId: row.client_id,
  clientCode: row.client_code,
  clientStatus: row.client_status,
  resetPermission: row.reset_permission,
});

export class DuplicateSuperAdminError extends Error {
  constructor() {
    super("A Super Admin account with this email already exists.");
    this.name = "DuplicateSuperAdminError";
  }
}

const releaseAdvisoryLock = async (connection: PoolConnection): Promise<void> => {
  await connection.query("SELECT RELEASE_LOCK(?)", [SUPER_ADMIN_LOCK_NAME]);
};

export class MySqlAuthRepository implements AuthRepository {
  constructor(private readonly pool: Pool) {}

  async verifySchema(): Promise<void> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS table_count
			 FROM INFORMATION_SCHEMA.TABLES
			 WHERE TABLE_SCHEMA = DATABASE()
			   AND TABLE_NAME IN ('clients', 'users', 'user_sessions')`,
    );

    if (Number(rows[0]?.table_count) !== 3) {
      throw new Error("Required authentication tables are unavailable.");
    }
  }

  async superAdminEmailExists(email: string): Promise<boolean> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      "SELECT 1 FROM users WHERE role = 'super_admin' AND LOWER(email) = LOWER(?) LIMIT 1",
      [email],
    );

    return rows.length > 0;
  }

  async createSuperAdmin(input: CreateSuperAdminInput): Promise<void> {
    const connection = await this.pool.getConnection();
    let lockAcquired = false;

    try {
      await connection.beginTransaction();

      // MariaDB permits multiple NULL values in UNIQUE(client_id, email).
      // The advisory lock serializes all Super Admin creation attempts so the
      // duplicate check and insert remain atomic even when requests race.
      const [lockRows] = await connection.query<RowDataPacket[]>("SELECT GET_LOCK(?, ?) AS acquired", [
        SUPER_ADMIN_LOCK_NAME,
        LOCK_TIMEOUT_SECONDS,
      ]);
      lockAcquired = Number(lockRows[0]?.acquired) === 1;

      if (!lockAcquired) {
        throw new Error("Could not acquire the Super Admin creation lock.");
      }

      const [existingRows] = await connection.execute<UserRow[]>(
        "SELECT id FROM users WHERE role = 'super_admin' AND email = ? FOR UPDATE",
        [input.email],
      );

      if (existingRows.length > 0) {
        throw new DuplicateSuperAdminError();
      }

      await connection.execute(
        `INSERT INTO users
					(client_id, name, email, password_hash, role, reset_permission, status)
				 VALUES (NULL, ?, ?, ?, 'super_admin', 'allowed', 'active')`,
        [input.name, input.email, input.passwordHash],
      );

      await connection.commit();
    } catch (error) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        logger.error(
          {
            ...errorContext(rollbackError),
            event: "super_admin_transaction_rollback_failed",
            operation: "create_super_admin",
          },
          "Super Admin transaction rollback failed; preserving the original error",
        );
      }
      throw error;
    } finally {
      if (lockAcquired) {
        try {
          await releaseAdvisoryLock(connection);
        } catch (releaseError) {
          logger.error(
            {
              ...errorContext(releaseError),
              event: "super_admin_lock_release_failed",
              operation: "create_super_admin",
            },
            "Super Admin advisory-lock release failed",
          );
        }
      }
      connection.release();
    }
  }

  async findSuperAdminByEmail(email: string): Promise<StoredUser | null> {
    const [rows] = await this.pool.execute<UserRow[]>(
      `SELECT u.id, u.name, u.email, u.password_hash, u.role, u.status, u.reset_permission,
					u.client_id, NULL AS client_code, NULL AS client_status
			 FROM users u
			 WHERE LOWER(u.email) = LOWER(?) AND u.role = 'super_admin'
			 LIMIT 1`,
      [email],
    );

    return rows[0] ? toStoredUser(rows[0]) : null;
  }

  async findClientUserByCredentials(email: string, clientCode: string): Promise<StoredUser | null> {
    const [rows] = await this.pool.execute<UserRow[]>(
      `SELECT u.id, u.name, u.email, u.password_hash, u.role, u.status, u.reset_permission,
					u.client_id, c.client_code, c.status AS client_status
			 FROM users u
			 INNER JOIN clients c ON c.id = u.client_id
			 WHERE LOWER(u.email) = LOWER(?) AND c.client_code = ? AND u.role = 'user'
			 LIMIT 1`,
      [email, clientCode],
    );

    return rows[0] ? toStoredUser(rows[0]) : null;
  }

  async getAuthenticatedProfile(userId: number): Promise<AuthenticatedProfile | null> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT u.email, c.client_name AS clientName, c.client_code AS clientCode
			 FROM users u
			 LEFT JOIN clients c ON c.id = u.client_id
			 WHERE u.id = ? AND u.status = 'active'
			 LIMIT 1`,
      [userId],
    );

    const row = rows[0];
    return row
      ? {
          email: String(row.email),
          clientName: row.clientName === null ? null : String(row.clientName),
          clientCode: row.clientCode === null ? null : String(row.clientCode),
        }
      : null;
  }
}
