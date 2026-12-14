// Types for gtbAuth.js (Glad To Build shared sign-in).
export declare function gtbAuth(): {
  storageKey?: string;
  storage?: { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
};
