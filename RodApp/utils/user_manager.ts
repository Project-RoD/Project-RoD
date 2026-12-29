import * as Crypto from 'expo-crypto';
import { deleteItem, readItem, saveItem } from './storage';

const USER_ID_KEY = 'rod_user_id_v1';

interface User {
  id: string;
  isNew: boolean; // True until the app is closed for the first time
}

// Everyone who asks shares this, so two calls at the same time can't create two IDs
let user: Promise<User> | null = null;

/**
 * Throws if the ID can't be read or saved. RootLayout then shows "Try again".
 * Never make up a temporary ID here: people would lose or share their chats.
 */
export function getOrCreateUserId(): Promise<User> {
  if (!user) {
    user = loadOrCreateUser().catch((error) => {
      user = null; // So the next call tries again
      throw error;
    });
  }
  return user;
}

async function loadOrCreateUser(): Promise<User> {
  const savedId = await readItem(USER_ID_KEY);
  if (savedId) return { id: savedId, isNew: false };

  const newId = Crypto.randomUUID();
  await saveItem(USER_ID_KEY, newId);
  return { id: newId, isNew: true };
}

// Helper to clear ID (for "Logout" button later)
export async function clearUserId() {
  await deleteItem(USER_ID_KEY);
  user = null;
}
