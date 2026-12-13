const API_KEY_STORAGE = 'lt.anthropicKey';

/** Kept in localStorage on this device only: never in the code, the database, or backups. */
export const apiKey = {
  get: () => localStorage.getItem(API_KEY_STORAGE) ?? '',
  set: (k: string) => localStorage.setItem(API_KEY_STORAGE, k.trim()),
  clear: () => localStorage.removeItem(API_KEY_STORAGE),
};
