import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

const KEY_API = '@aletheia/api_base_url';
const KEY_REGISTRANT = '@aletheia/registrant_id';

/** Emulador Android → host da máquina; simulador iOS costuma aceitar localhost. Celular físico: ajustar nas configurações do app (IP da sua rede). */
export function fallbackApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv?.trim()) return fromEnv.trim().replace(/\/$/, '');
  if (Platform.OS === 'android') return 'http://10.0.2.2:8080';
  return 'http://localhost:8080';
}

export async function getApiBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(KEY_API);
  if (saved?.trim()) return saved.trim().replace(/\/$/, '');
  return fallbackApiUrl();
}

export async function saveApiBaseUrl(url: string): Promise<void> {
  const trimmed = url.trim().replace(/\/$/, '');
  await AsyncStorage.setItem(KEY_API, trimmed);
}

export async function getOrCreateRegistrantId(): Promise<string> {
  const existing = await AsyncStorage.getItem(KEY_REGISTRANT);
  if (existing?.trim()) return existing.trim();
  const id = `anonymous:${Crypto.randomUUID()}`;
  await AsyncStorage.setItem(KEY_REGISTRANT, id);
  return id;
}
