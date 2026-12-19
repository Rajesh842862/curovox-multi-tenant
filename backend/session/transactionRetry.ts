import { Pool, PoolConnection } from "mysql2/promise";
import { logger } from "../config/logger";
import { errorContext } from "../config/errorContext";
const MAX_ATTEMPTS = 3;

/** Retry only a transaction that the database explicitly rolled back as a deadlock victim. */
export async function transactionRetry<T>(
	pool: Pool, operation: string, work: (connection: PoolConnection) => Promise<T>
): Promise<T> {
	for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
		const connection = await pool.getConnection();
		try {
			await connection.beginTransaction();
			const result = await work(connection);
			await connection.commit();
			return result;
		} catch (error) {
			try {
				await connection.rollback();
			} catch (rollbackError) {
				logger.error({
					...errorContext(rollbackError),
					event: "transaction_rollback_failed",
					operation,
					attempt,
				}, "Transaction rollback failed; preserving the original error");
			}
			const deadlock = (error as { code?: string }).code === "ER_LOCK_DEADLOCK";
			if (!deadlock || attempt === MAX_ATTEMPTS) {
				if (deadlock) logger.warn({
					...errorContext(error),
					event: "transaction_deadlock_exhausted",
					operation,
					attempt,
				}, "Transaction deadlock retry limit reached");
				throw error;
			}
			logger.warn({
				...errorContext(error),
				event: "transaction_deadlock_retry",
				operation,
				attempt,
			}, "Transaction deadlock; retrying");
		} finally {
			connection.release();
		}
	}
	throw new Error("Transaction retry limit reached.");
}
