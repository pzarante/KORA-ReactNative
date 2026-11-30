
// [ALMACENAMIENTO] Contrato del almacenamiento local clave/valor, más operaciones de listas (storeEntry, getAllEntries, replaceEntries) y clearAll.
export interface ILocalPreferences {
    storeData <T>(key: string, value: T) :Promise<void>;
    retrieveData <T>(key: string): Promise<T | null>;
    removeData (key: string): Promise<void>;

    storeEntry<T>(key: string, entry: T): Promise<void>;
    getAllEntries<T>(key: string): Promise<T[]>;
    replaceEntries<T>(key: string, entries: T[]): Promise<void>;

    clearAll(): Promise<void>;
}