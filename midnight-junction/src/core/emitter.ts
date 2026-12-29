/** Minimal typed event bus. Systems talk through this instead of importing each other. */
export class Emitter<T extends object> {
  private map = new Map<keyof T, Set<(p: never) => void>>();
  on<K extends keyof T>(key: K, fn: (payload: T[K]) => void): () => void {
    let set = this.map.get(key);
    if (!set) this.map.set(key, (set = new Set()));
    set.add(fn as (p: never) => void);
    return () => set!.delete(fn as (p: never) => void);
  }
  emit<K extends keyof T>(key: K, payload: T[K]): void {
    this.map.get(key)?.forEach((fn) => (fn as (p: T[K]) => void)(payload));
  }
}
