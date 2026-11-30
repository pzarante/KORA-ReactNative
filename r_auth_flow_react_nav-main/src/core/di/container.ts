export class Container {
  private singletons = new Map<symbol, unknown>();
  // [INYECCION] Guarda una instancia única bajo un token
  register<T>(token: symbol, instance: T) {
    this.singletons.set(token, instance);
    return this;
  }
  // [INYECCION] Devuelve la instancia registrada (falla si no se registró en DIProvider)
  resolve<T>(token: symbol): T {
    const v = this.singletons.get(token);
    if (!v) throw new Error(`No provider for ${String(token)}`);
    return v as T;
  }
}
