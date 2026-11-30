import { LocalPreferencesAsyncStorage } from "@/src/shared/storage/LocalPreferencesAsyncStorage";
import { skippedReason } from "@/src/core/roble/RobleDatabase";
import { ResilientHttpClient } from "@/src/core/roble/ResilientHttpClient";
import { friendlyStatusMessage, NOT_SAVED_MESSAGE } from "@/src/core/roble/friendlyError";
import { AsyncStorageCache } from "@/src/shared/storage/AsyncStorageCache";
import { userIdFromToken } from "@/src/core/userIdFromToken";
import { canJoinProjects, detailsForRole, UserProfile } from "../../domain/entities/UserProfile";
import { AuthRemoteDataSource } from "./AuthRemoteDataSource";
import { ProfileDataSource } from "./ProfileDataSource";

type RemoteProfile = { _id?: string; user_id?: string; onboarding_completado?: string | null };

export class ProfileRemoteDataSourceImp implements ProfileDataSource {
  private readonly baseUrl: string;
  private readonly cacheScope: string;
  // [ALMACENAMIENTO] Lee el token de sesión desde AsyncStorage
  private readonly prefs = LocalPreferencesAsyncStorage.getInstance();

  constructor(
    projectId = process.env.EXPO_PUBLIC_ROBLE_PROJECT_ID,
    // Optional so tests can build it alone; the app passes it so an expired token gets refreshed.
    // [INYECCION] Recibe el datasource de auth para refrescar el token en 401
    private readonly authService?: AuthRemoteDataSource,
  ) {
    if (!projectId) throw new Error("Missing EXPO_PUBLIC_ROBLE_PROJECT_ID env var");
    // [CONFIG] URL base de Roble Database: <API_URL>/database/<projectId>
    const apiUrl = (process.env.EXPO_PUBLIC_ROBLE_API_URL ?? "https://roble-api.test-openlab.uninorte.edu.co").replace(/\/$/, "");
    this.baseUrl = `${apiUrl}/database/${projectId}`;
    this.cacheScope = encodeURIComponent(this.baseUrl);
  }

  async saveProfile(profile: Omit<UserProfile, "userId">): Promise<void> {
    const token = await this.prefs.retrieveData<string>("token");
    if (!token) throw new Error("No hay una sesión activa para guardar el perfil");

    const userId = userIdFromToken(token);
    const completeProfile: UserProfile = { ...profile, userId };
    const existing = await this.findProfile(userId);
    // [LLAMADA API] findProfile (GET previo) decide: si ya existe el perfil PUT /update, si no POST /insert en tabla Usuario
    const response = existing
      ? await this.send(`${this.baseUrl}/update`, {
          method: "PUT",
          body: JSON.stringify({
            tableName: "Usuario",
            idColumn: "_id",
            idValue: existing._id,
            updates: this.toRecord(completeProfile, existing.onboarding_completado),
          }),
        })
      : await this.send(`${this.baseUrl}/insert`, {
          method: "POST",
          body: JSON.stringify({ tableName: "Usuario", records: [this.toRecord(completeProfile)] }),
        });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      console.warn(`Roble profile save failed (${response.status})`, body);
      throw new Error(`No se pudo guardar el perfil: ${friendlyStatusMessage(response.status)}`);
    }
    // [RIESGO] En insert, si Roble responde 2xx pero omite la fila (skippedReason) se lanza error
    if (!existing) {
      const body = await Promise.resolve().then(() => response.json()).catch(() => ({}));
      const reason = skippedReason(body);
      if (reason) {
        console.warn("Roble skipped the profile row:", reason);
        throw new Error(`No se pudo guardar el perfil: ${NOT_SAVED_MESSAGE}`);
      }
    }
    await Promise.all([
      // [ALMACENAMIENTO] Invalida la caché local de perfiles tras guardar
      AsyncStorageCache.remove(this.profileCacheKey(userId)),
      AsyncStorageCache.remove(`profiles:all:${this.cacheScope}`),
    ]);
  }

  async getProfile(userId?: string): Promise<UserProfile | null> {
    const token = await this.prefs.retrieveData<string>("token");
    if (!token) return null;
    const requestedUserId = userId ?? userIdFromToken(token);
    // [ALMACENAMIENTO] Caché AsyncStorage: fresca → la devuelve sin red; vieja → la devuelve y revalida en segundo plano; sin caché → red, y si falla, error
    return this.withCache(this.profileCacheKey(requestedUserId), async () => {
      const row = await this.findProfile(requestedUserId);
      return row ? this.fromRow(row) : null;
    });
  }

  async listProfiles(): Promise<UserProfile[]> {
    return this.withCache(`profiles:all:${this.cacheScope}`, async () => {
      // [LLAMADA API] GET /read de todos los perfiles (tabla Usuario)
      const response = await this.send(`${this.baseUrl}/read?tableName=Usuario`);
      if (response.status === 404) return [];
      if (!response.ok) throw new Error(`No se pudieron cargar los perfiles: ${friendlyStatusMessage(response.status)}`);
      const rows = await response.json();
      return Array.isArray(rows) ? rows.map((row) => this.fromRow(row)) : [];
    });
  }

  private profileCacheKey(userId: string): string {
    return `profile:${this.cacheScope}:${userId}`;
  }

  private async withCache<T>(key: string, load: () => Promise<T>): Promise<T> {
    const cached = await AsyncStorageCache.read<T>(key);
    if (cached?.fresh) return cached.value;

    if (cached) {
      void load()
        .then((value) => AsyncStorageCache.write(key, value))
        .catch((error) => console.warn(`Profile cache revalidation failed for ${key}`, error));
      return cached.value;
    }

    try {
      const value = await load();
      await AsyncStorageCache.write(key, value);
      return value;
    } catch (error) {
      const fallback = await AsyncStorageCache.read<T>(key);
      if (fallback) return fallback.value;
      throw error;
    }
  }

  private fromRow(row: any): UserProfile {
    const nombreCompleto = row.nombre_completo ?? "";
    const rol = row.rol ?? "";
    return {
      userId: row.user_id,
      nombreCompleto,
      rol,
      habilidades: Array.isArray(row.habilidades) ? row.habilidades : [],
      infoAdicional: row.info_adicional ?? "",
      whatsapp: row.whatsapp ?? "",
      correoContacto: row.correo_contacto ?? "",
      carrera: row.carrera ?? "",
      semestre: row.semestre ?? "",
      departamento: row.departamento ?? "",
      asignaturas: row.asignaturas ?? "",
      anioEgreso: row.anio_egreso ?? "",
      cargo: row.cargo ?? "",
      // Derived from the data, not the column: onboarding_completado is always filled (see toRecord).
      onboardingCompletado: canJoinProjects({ nombreCompleto, rol }),
    };
  }

  /** Sends with the session token; on 401 refreshes it once and retries, like RobleDatabase. */
  private async send(url: string, init: RequestInit = {}): Promise<Response> {
    const request = async () => {
      const token = await this.prefs.retrieveData<string>("token");
      return ResilientHttpClient.request(url, {
        ...init,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      });
    };
    // [LLAMADA API] Petición con Bearer token; ante 401 intenta refresh una vez y reintenta; si el refresh falla devuelve el 401 original
    const response = await request();
    if (response.status !== 401 || !this.authService) return response;
    const refreshed = await this.authService.refreshToken().catch(() => false);
    return refreshed ? request() : response;
  }

  private async findProfile(userId: string): Promise<RemoteProfile | undefined> {
    // [LLAMADA API] GET /read del perfil filtrado por user_id
    const response = await this.send(`${this.baseUrl}/read?tableName=Usuario&user_id=${encodeURIComponent(userId)}`);
    if (response.status === 404) return undefined;
    if (!response.ok) {
      throw new Error(`No se pudo cargar el perfil: ${friendlyStatusMessage(response.status)}`);
    }
    const rows = (await response.json()) as RemoteProfile[];
    // Never trust rows[0]: if the filter is ignored, it would be another user's profile.
    return rows.find((row) => row.user_id === userId);
  }

  private toRecord(profile: UserProfile, completedAt?: string | null) {
    // Only the current role's details are kept; the columns come from docs/roble/perfil_y_guardados.sql.
    const details = detailsForRole(profile.rol, profile);
    return {
      user_id: profile.userId,
      nombre_completo: profile.nombreCompleto,
      rol: profile.rol,
      habilidades: profile.habilidades,
      info_adicional: profile.infoAdicional,
      whatsapp: profile.whatsapp,
      correo_contacto: profile.correoContacto,
      carrera: details.carrera || null,
      semestre: details.semestre || null,
      departamento: details.departamento || null,
      asignaturas: details.asignaturas || null,
      anio_egreso: details.anioEgreso || null,
      cargo: details.cargo || null,
      // Roble keeps this column NOT NULL and its SQL console can't change that, so it always holds a
      // date: when the profile was first saved. Whether onboarding is done is derived on read.
      onboarding_completado: completedAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
}