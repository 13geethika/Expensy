import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'netwise-session-token';
let memoryToken: string | null = null;

export async function readSessionToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  memoryToken = await SecureStore.getItemAsync(TOKEN_KEY);
  return memoryToken;
}

export async function writeSessionToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  memoryToken = token;
}

export async function clearSessionToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } finally {
    memoryToken = null;
  }
}
