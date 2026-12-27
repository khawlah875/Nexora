import type {
  BrandIdentityRecord,
  DatabaseBackupRecord,
  GameProjectRecord,
  PresentationDeck,
  SmartDatabaseSchema,
} from '../types/platform';

function readList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeList<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export const presentationStorage = {
  list: (ownerId: string) => readList<PresentationDeck>(`nexora_decks_v1:${ownerId}`),
  save: (deck: PresentationDeck): PresentationDeck[] => {
    const next = [
      { ...deck, updatedAt: new Date().toISOString() },
      ...presentationStorage.list(deck.ownerId).filter((d) => d.id !== deck.id),
    ].slice(0, 20);
    writeList(`nexora_decks_v1:${deck.ownerId}`, next);
    return next;
  },
  remove: (ownerId: string, id: string): PresentationDeck[] => {
    const next = presentationStorage.list(ownerId).filter((d) => d.id !== id);
    writeList(`nexora_decks_v1:${ownerId}`, next);
    return next;
  },
};

export const databaseStorage = {
  listSchemas: (ownerId: string) => readList<SmartDatabaseSchema>(`nexora_db_schemas_v1:${ownerId}`),
  saveSchema: (schema: SmartDatabaseSchema): SmartDatabaseSchema[] => {
    const next = [
      { ...schema, updatedAt: new Date().toISOString() },
      ...databaseStorage.listSchemas(schema.ownerId).filter((s) => s.id !== schema.id),
    ].slice(0, 20);
    writeList(`nexora_db_schemas_v1:${schema.ownerId}`, next);
    return next;
  },
  removeSchema: (ownerId: string, id: string): SmartDatabaseSchema[] => {
    const next = databaseStorage.listSchemas(ownerId).filter((s) => s.id !== id);
    writeList(`nexora_db_schemas_v1:${ownerId}`, next);
    return next;
  },
  listBackups: (ownerId: string) => readList<DatabaseBackupRecord>(`nexora_db_backups_v1:${ownerId}`),
  saveBackup: (ownerId: string, backup: DatabaseBackupRecord): DatabaseBackupRecord[] => {
    const next = [backup, ...databaseStorage.listBackups(ownerId)].slice(0, 25);
    writeList(`nexora_db_backups_v1:${ownerId}`, next);
    return next;
  },
};

export const gameStorage = {
  list: (ownerId: string) => readList<GameProjectRecord>(`nexora_games_v1:${ownerId}`),
  save: (game: GameProjectRecord): GameProjectRecord[] => {
    const next = [
      { ...game, updatedAt: new Date().toISOString() },
      ...gameStorage.list(game.ownerId).filter((g) => g.id !== game.id),
    ].slice(0, 20);
    writeList(`nexora_games_v1:${game.ownerId}`, next);
    return next;
  },
  remove: (ownerId: string, id: string): GameProjectRecord[] => {
    const next = gameStorage.list(ownerId).filter((g) => g.id !== id);
    writeList(`nexora_games_v1:${ownerId}`, next);
    return next;
  },
};

export const brandStorage = {
  list: (ownerId: string) => readList<BrandIdentityRecord>(`nexora_brands_v1:${ownerId}`),
  save: (brand: BrandIdentityRecord): BrandIdentityRecord[] => {
    const next = [
      { ...brand, updatedAt: new Date().toISOString() },
      ...brandStorage.list(brand.ownerId).filter((b) => b.id !== brand.id),
    ].slice(0, 20);
    writeList(`nexora_brands_v1:${brand.ownerId}`, next);
    return next;
  },
  remove: (ownerId: string, id: string): BrandIdentityRecord[] => {
    const next = brandStorage.list(ownerId).filter((b) => b.id !== id);
    writeList(`nexora_brands_v1:${ownerId}`, next);
    return next;
  },
};
