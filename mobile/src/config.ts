import { Platform } from 'react-native';

const fallback = Platform.OS === 'web' ? 'http://localhost:3333' : 'http://192.168.1.4:3333';

/** URL do gateway. Defina EXPO_PUBLIC_API_URL em mobile/.env (ver .env.example). */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? fallback).replace(/\/$/, '');
