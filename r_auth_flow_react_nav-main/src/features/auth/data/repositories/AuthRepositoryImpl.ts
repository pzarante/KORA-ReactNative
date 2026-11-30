import { AuthUser } from "../../domain/entities/AuthUser";
import { AuthRepository } from "../../domain/repositories/AuthRepository";
import { AuthRemoteDataSource } from "../datasources/AuthRemoteDataSource";

export class AuthRepositoryImpl implements AuthRepository {
  private dataSource: AuthRemoteDataSource;

  // [INYECCION] Recibe el datasource (real o mock) lo construye DIProvider
  constructor(dataSource: AuthRemoteDataSource) {
    this.dataSource = dataSource;
  }

  async login(email: string, password: string): Promise<void> {
    return this.dataSource.login(email, password);
  }

  async signup(email: string, password: string): Promise<boolean> {
    return this.dataSource.signUp(email, password);
  }

  async resendCode(email: string): Promise<void> {
    return this.dataSource.resendCode(email);
  }

  async logout(): Promise<void> {
    return this.dataSource.logOut();
  }

  async getCurrentUser(): Promise<AuthUser | null> {
    return this.dataSource.getCurrentUser();
  }

  async forgotPassword(email: string): Promise<void> {
    return this.dataSource.forgotPassword(email);
  }

  async validate(email: string, validationCode: string): Promise<void> {
    return this.dataSource.validate(email, validationCode);
  }
}
