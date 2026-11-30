
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ILocalPreferences } from './iLocalPreferences';

export class LocalPreferencesAsyncStorage implements ILocalPreferences {

    private static instance: LocalPreferencesAsyncStorage;

    private constructor() {
        // private so no one can do new LocalPreferencesAsyncStorage() from outside
    }

    // [ALMACENAMIENTO] Singleton compartido sobre AsyncStorage (token, borradores, etc.)
    static getInstance(): LocalPreferencesAsyncStorage {
        if (!LocalPreferencesAsyncStorage.instance) {
        LocalPreferencesAsyncStorage.instance = new LocalPreferencesAsyncStorage();
        }
        return LocalPreferencesAsyncStorage.instance;
    }


    // [RIESGO] Todos los métodos capturan errores y solo hacen console.error (retrieveData devuelve null): un fallo al guardar el token pasa en silencio.
    async storeData<T>(key: string, value: T): Promise<void> {
        try {
            const jsonValue = JSON.stringify(value);
            await AsyncStorage.setItem(key, jsonValue);
        } catch (e) {
            console.error(`Error storing data for ${key}`, e);
        }
    }
    async retrieveData<T>(key: string): Promise<T | null> {
        try {
            const jsonValue = await AsyncStorage.getItem(key);
            return jsonValue ? JSON.parse(jsonValue) : null;
        } catch (e) {
            console.error(`Error retrieving data for ${key}`, e);
            return null;
        }
    }
    async removeData(key: string): Promise<void> {
        try {
            await AsyncStorage.removeItem(key);
        } catch (e) {
            console.error(`Error removing data for ${key}`, e);
        }
    }

}
