// [CONFIG] Lectura de las variables de entorno de Roble; se evalúa al llamar (los tests pueden cambiar el env).
export const robleApiUrl = (): string => process.env.EXPO_PUBLIC_ROBLE_API_URL ?? "https://roble-api.test-openlab.uninorte.edu.co";
export const robleProjectId = (): string | undefined => process.env.EXPO_PUBLIC_ROBLE_PROJECT_ID;
