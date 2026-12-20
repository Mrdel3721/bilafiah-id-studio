import { Employee } from '@/types';

const STORAGE_KEY = 'bilafiah-employees-v1';

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function loadEmployees(): Employee[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Employee[];
  } catch {
    return [];
  }
}

export function saveEmployees(employees: Employee[]): void {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(employees));
  } catch {
    // Ignore quota errors silently
  }
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
}

export function formatDateISO(date: Date): string {
  return date.toISOString().split('T')[0] ?? '';
}

export function parseISODate(iso: string): Date | null {
  const d = new Date(iso + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isValidISODate(iso: string): boolean {
  return parseISODate(iso) !== null;
}

export function formatDisplayDate(iso: string): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
