import type { TemplateCategory } from '@/types';

// Category labels keep Meta's own names; the descriptions explain them in Indonesian.
export const CATEGORIES: { value: TemplateCategory; label: string; description: string }[] = [
  { value: 'MARKETING', label: 'Marketing', description: 'Promosikan produk, layanan, atau bisnis Anda' },
  { value: 'UTILITY', label: 'Utility', description: 'Kirim info akun, status pesanan, pengingat, dan sejenisnya' },
  { value: 'AUTHENTICATION', label: 'Authentication', description: 'Kirim kode agar pelanggan bisa masuk ke akunnya' },
];

export type MarketingMessageType = 'GENERAL' | 'CAROUSEL';

export const MARKETING_MESSAGE_TYPES: { value: MarketingMessageType; label: string; description: string }[] = [
  { value: 'GENERAL', label: 'Umum', description: 'Promosi dengan teks, media, dan tombol interaktif' },
  { value: 'CAROUSEL', label: 'Carousel', description: 'Promosi dengan beberapa kartu produk yang bisa digeser, masing-masing dengan tombol' },
];
