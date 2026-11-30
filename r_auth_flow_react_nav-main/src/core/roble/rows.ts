/** Roble guarda las listas como JSON: devuelve siempre un string[] (vacío si no es un arreglo). */
export const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
