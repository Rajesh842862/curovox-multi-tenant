export type LoginMode = "super_admin" | "client";

export interface StoredUser {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: "super_admin" | "user";
  status: "active" | "inactive";
  clientId: number | null;
  clientCode: string | null;
  clientStatus: "active" | "inactive" | null;
  resetPermission?: "allowed" | "blocked";
}

export interface CreateSuperAdminInput {
  name: string;
  email: string;
  passwordHash: string;
}

export interface LoginInput {
  mode: LoginMode;
  email: string;
  password: string;
  clientCode?: string;
}

export interface AuthenticatedIdentity {
  id: number;
  name: string;
  email: string;
  role: "super_admin" | "user";
  clientId: number | null;
  clientCode: string | null;
  resetPermission?: "allowed" | "blocked";
}

export interface AuthenticatedProfile {
  email: string;
  clientName: string | null;
  clientCode: string | null;
}

export interface AuthRepository {
  createSuperAdmin(input: CreateSuperAdminInput): Promise<void>;
  verifySchema(): Promise<void>;
  superAdminEmailExists(email: string): Promise<boolean>;
  findSuperAdminByEmail(email: string): Promise<StoredUser | null>;
  findClientUserByCredentials(email: string, clientCode: string): Promise<StoredUser | null>;
  getAuthenticatedProfile?(userId: number): Promise<AuthenticatedProfile | null>;
}
