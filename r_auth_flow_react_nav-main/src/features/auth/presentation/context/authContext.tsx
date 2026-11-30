import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

import { useDI } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { LocalPreferencesAsyncStorage } from "@/src/shared/storage/LocalPreferencesAsyncStorage";
import { AuthUser } from "../../domain/entities/AuthUser";
import { canJoinProjects } from "../../domain/entities/UserProfile";
import { ProfileDraft } from "../../domain/repositories/ProfileRepository";
import { AuthUseCases } from "../../domain/use-cases/AuthUseCases";
import { ProfileUseCases } from "../../domain/use-cases/ProfileUseCases";

export type { ProfileDraft };

const emptyProfile: ProfileDraft = {
  nombreCompleto: "",
  rol: "",
  habilidades: [],
  infoAdicional: "",
  whatsapp: "",
  correoContacto: "",
  onboardingCompletado: false,
};

export type AuthContextType = {
  loggedUser: AuthUser | null;
  isLoggedIn: boolean;
  needsOnboarding?: boolean;
  /** True until the saved session (if any) has been checked at startup. */
  restoring?: boolean;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  login: (email: string, password: string) => Promise<void>;
  /** Resolves true when the account must be verified with the e-mailed code (VerifyEmail screen). */
  signup: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<boolean>;
  /** Verifies the e-mailed code and logs in the account just created; resolves the error message or null. */
  validate: (email: string, validationCode: string) => Promise<string | null>;
  resendCode: (email: string) => Promise<string | null>;
  getLoggedUser: () => Promise<AuthUser | null>;
  profile: ProfileDraft;
  updateProfile: (patch: Partial<ProfileDraft>) => void;
  /** Saves the profile (plus `patch`) to Roble; used when finishing, skipping or editing it. */
  completeProfile: (patch?: Partial<ProfileDraft>) => Promise<boolean>;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const di = useDI();

  // [INYECCION] Obtiene los casos de uso de auth y perfil del contenedor DI
  const authUseCases = useMemo(() => di.resolve<AuthUseCases>(TOKENS.AuthUseCases), [di]);
  const profileUseCases = useMemo(() => di.resolve<ProfileUseCases>(TOKENS.ProfileUseCases), [di]);
  // [ALMACENAMIENTO] AsyncStorage para el borrador local del perfil
  const prefs = LocalPreferencesAsyncStorage.getInstance();

  const [loggedUser, setLoggedUser] = useState<AuthUser | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileDraft>(emptyProfile);
  // Memory only: lets the VerifyEmail screen log in after the code without asking for the password again.
  const pendingSignup = useRef<{ email: string; password: string } | null>(null);

  const clearError = () => setError(null);

  useEffect(() => {
    // [FLUJO] Al arrancar restaura la sesión guardada (sin validar el token) y decide si hay usuario logueado
    authUseCases.getCurrentUser()
      .then((user) => {
        setLoggedUser(user);
        setIsLoggedIn(!!user);
      })
      .catch(() => setIsLoggedIn(false))
      .finally(() => {
        setLoading(false);
        setRestoring(false);
      });
  }, []);

  useEffect(() => {
    // [ALMACENAMIENTO] Carga el borrador de perfil guardado localmente
    prefs.retrieveData<ProfileDraft>("profile_draft").then((saved) => {
      if (saved) setProfile({ ...emptyProfile, ...saved });
    });
  }, []);

  // The local draft can belong to another account, so the saved Roble profile wins once logged in.
  useEffect(() => {
    if (!isLoggedIn) return;
    // [LLAMADA API] Trae el perfil de Roble al iniciar sesión (sin red si la caché está fresca)
    profileUseCases.getProfile()
      .then((saved) => {
        if (saved) {
          const { userId: _userId, ...draft } = saved;
          setProfile({ ...emptyProfile, ...draft });
        }
      })
      .catch(() => {});
  }, [isLoggedIn, profileUseCases]);

  const updateProfile = (patch: Partial<ProfileDraft>) => {
    setProfile((current) => {
      const next = { ...current, ...patch };
      // [ALMACENAMIENTO] Persiste el borrador del perfil en AsyncStorage
      void prefs.storeData("profile_draft", next);
      return next;
    });
  };

  // The profile (memory + draft) belongs to one account: drop it whenever the account changes.
  const resetProfile = () => {
    setProfile(emptyProfile);
    void prefs.removeData("profile_draft");
  };

  const completeProfile = async(patch: Partial<ProfileDraft> = {}) => {
    clearError();
    const merged = { ...profile, ...patch };
    // onboardingCompletado se recalcula siempre: true solo si el perfil cumple canJoinProjects (nombre y rol)
    const completed = { ...merged, onboardingCompletado: canJoinProjects(merged) };
    try {
      // [LLAMADA API] Guarda el perfil en Roble
      await profileUseCases.saveProfile(completed);
      setProfile(completed);
      await prefs.storeData("profile_draft", completed);
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el perfil");
      return false;
    }
  };

  const login = async (email: string, password: string) => {
    clearError();
    try {
      setLoading(true);
      // [LLAMADA API] Login contra Roble
      await authUseCases.login(email, password);
      resetProfile();
      setNeedsOnboarding(false);
      // [FLUJO] Marca sesión activa: RootNavigator cambia al stack autenticado
      setIsLoggedIn(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const signup = async (email: string, password: string) => {
    clearError();
    try {
      setLoading(true);
      // [LLAMADA API] Registro en Roble; true si requiere verificar el correo
      if (await authUseCases.signup(email, password)) {
        pendingSignup.current = { email, password };
        return true;
      }
      resetProfile();
      // Set before isLoggedIn: without batching, AuthenticatedStack mounts with the stale value.
      // [FLUJO] Cuenta nueva: entra logueado directo al onboarding
      setNeedsOnboarding(true);
      setIsLoggedIn(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
    return false;
  };

  const logout = async () => {
    clearError();
    try {
      setLoading(true);
      // [LLAMADA API] Cierra sesión en Roble y borra tokens locales
      await authUseCases.logout();
      resetProfile();
      // [FLUJO] Sin sesión: RootNavigator vuelve a las pantallas públicas
      setIsLoggedIn(false);
      setNeedsOnboarding(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Logout failed");
    } finally {
      setLoading(false);
    }
  };

  const forgotPassword = async (email: string) => {
    clearError();
    try {
      setLoading(true);
      // [LLAMADA API] Solicita el correo de recuperación de contraseña
      await authUseCases.forgotPassword(email);
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No pudimos enviar el enlace. Intenta de nuevo más tarde.");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const validate = async (email: string, validationCode: string) => {
    clearError();
    try {
      setLoading(true);
      // [LLAMADA API] Verifica el código del correo
      await authUseCases.validate(email, validationCode);
      const pending = pendingSignup.current;
      if (pending?.email === email) {
        // [FLUJO] Solo si el registro se hizo en esta sesión de la app (pendingSignup en memoria): inicia sesión y manda al onboarding
        // [LLAMADA API] Login con la contraseña guardada en memoria
        // [RIESGO] Si validate() funciona pero login() falla, la cuenta queda verificada sin sesión y el error vuelve a VerifyEmail
        await authUseCases.login(email, pending.password);
        pendingSignup.current = null;
        resetProfile();
        setNeedsOnboarding(true);
        setIsLoggedIn(true);
      }
    } catch (err: unknown) {
      return err instanceof Error ? err.message : "No pudimos verificar el código";
    } finally {
      setLoading(false);
    }
    return null;
  };

  const resendCode = async (email: string) => {
    try {
      // [LLAMADA API] Reenvía el código de verificación
      await authUseCases.resendCode(email);
      return null;
    } catch (err: unknown) {
      return err instanceof Error ? err.message : "No pudimos reenviar el código";
    }
  };

  const getLoggedUser = async () => {
    try {
      return await authUseCases.getCurrentUser();
    } catch {
      return null;
    }
  }

  // [FLUJO] Expone el estado global de sesión y perfil a toda la app
  return (
    <AuthContext.Provider value={{ loggedUser, isLoggedIn, needsOnboarding, restoring, loading, error, clearError, login, signup, logout, forgotPassword, validate, resendCode, getLoggedUser, profile, updateProfile, completeProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
