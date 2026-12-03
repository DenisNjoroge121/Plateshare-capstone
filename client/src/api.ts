import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('plateshare_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'VENDOR' | 'CLAIMANT';
}

export interface FoodBatch {
  id: string;
  title: string;
  description: string;
  quantityTotal: number;
  quantityAvailable: number;
  weightKgPerUnit: number;
  expiresAt: string;
  vendor: { id: string; name: string };
}

export interface Reservation {
  id: string;
  batchId: string;
  quantity: number;
  status: 'RESERVED' | 'PICKED_UP' | 'EXPIRED';
  holdUntil: string;
  batch: FoodBatch;
}

export interface ImpactSummary {
  totalKgRescued: number;
  co2SavedKg: number;
  rescuedCount: number;
}