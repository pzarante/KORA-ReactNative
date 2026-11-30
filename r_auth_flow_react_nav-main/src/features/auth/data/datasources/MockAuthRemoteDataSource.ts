import { AuthUser } from "../../domain/entities/AuthUser";
import { AuthRemoteDataSource } from "./AuthRemoteDataSource";

// [MOCK] Sin Roble: signUp devuelve false (salta VerifyEmail) y getCurrentUser devuelve null (no persiste sesión)
export class MockAuthRemoteDataSource implements AuthRemoteDataSource {
  async login(): Promise<void> {}

  async signUp(): Promise<boolean> {
    return false;
  }

  async resendCode(): Promise<void> {}

  async logOut(): Promise<void> {}

  async validate(): Promise<void> {}

  async refreshToken(): Promise<boolean> {
    return true;
  }

  async forgotPassword(): Promise<void> {}

  async resetPassword(): Promise<boolean> {
    return true;
  }

  async verifyToken(): Promise<boolean> {
    return false;
  }

  async getCurrentUser(): Promise<AuthUser | null> {
    return null;
  }
}
