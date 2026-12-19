import bcrypt from "bcryptjs";
import { AuthenticatedIdentity, AuthRepository, LoginInput, StoredUser } from "./auth.types";

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid email or password.");
    this.name = "InvalidCredentialsError";
  }
}

const INVALID_CREDENTIALS_MESSAGE = "Invalid email, password, or client credentials.";

const verifyActiveUser = async (user: StoredUser | null, password: string): Promise<AuthenticatedIdentity> => {
  if (!user || user.status !== "active" || (user.role === "user" && user.clientStatus !== "active")) {
    throw new InvalidCredentialsError();
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    throw new InvalidCredentialsError();
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    clientId: user.clientId,
    clientCode: user.clientCode,
    resetPermission: user.resetPermission,
  };
};

export const authenticateWithCredentialVersion = async (
  repository: AuthRepository,
  input: LoginInput,
): Promise<{ identity: AuthenticatedIdentity; passwordHash: string }> => {
  try {
    const user =
      input.mode === "super_admin"
        ? await repository.findSuperAdminByEmail(input.email)
        : await repository.findClientUserByCredentials(input.email, input.clientCode ?? "");

    const identity = await verifyActiveUser(user, input.password);
    // verifyActiveUser guarantees the user exists when it succeeds.
    return { identity, passwordHash: user!.passwordHash };
  } catch (error) {
    if (error instanceof InvalidCredentialsError) throw error;
    throw error;
  }
};

export const authenticate = async (repository: AuthRepository, input: LoginInput): Promise<AuthenticatedIdentity> =>
  (await authenticateWithCredentialVersion(repository, input)).identity;

export { INVALID_CREDENTIALS_MESSAGE };
