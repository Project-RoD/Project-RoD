// Set in RodApp/.env. Empty if it's missing, and then the app shows how to fix it.
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

export const ENDPOINTS = {
  CHAT: `${API_BASE_URL}/chat`,
  TRANSCRIBE: `${API_BASE_URL}/transcribe`,
  SYNTHESIZE: `${API_BASE_URL}/synthesize`,
  HISTORY: `${API_BASE_URL}/history`,
  CONVERSATIONS: `${API_BASE_URL}/conversations`,
  GET_CHAT: `${API_BASE_URL}/chat`,
  FEEDBACK: `${API_BASE_URL}/feedback`,
  USER_LEVEL: `${API_BASE_URL}/user/level`,
  USER_STREAK: `${API_BASE_URL}/user/streak`,
  USER_ACTIVITY: `${API_BASE_URL}/user/activity`,
  MEDIA_NEWS: `${API_BASE_URL}/media/news`,
};