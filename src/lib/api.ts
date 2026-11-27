import { MaterialItem } from '../types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiFetch<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      (typeof data === 'object' && data && (data as any).error) ||
      (typeof data === 'string' && data) ||
      `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function uploadFile(file: File, title?: string, downloadable = true): Promise<MaterialItem> {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  formData.append('downloadable', String(downloadable));

  const res = await apiFetch<{ file: MaterialItem }>('/api/upload', {
    method: 'POST',
    body: formData,
  });
  return res.file;
}

export interface ParsedCsvStudent {
  name: string;
  studentId: string;
  email: string;
  username?: string;
}

export function parseStudentCsv(rawText: string): ParsedCsvStudent[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return [];

  const splitLine = (line: string): string[] => {
    const delimiter = line.includes('\t') ? '\t' : ',';
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result.map((s) => s.replace(/^"|"$/g, '').trim());
  };

  const rows = lines.map(splitLine);
  const firstLower = rows[0].map((c) => c.toLowerCase());
  const hasHeader =
    firstLower.some((c) => c.includes('name') || c.includes('id') || c.includes('email'));

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const students: ParsedCsvStudent[] = [];

  for (const cols of dataRows) {
    if (cols.length < 2) continue;
    const name = cols[0] || '';
    const studentId = cols[1] || '';
    const email = cols[2] || `${studentId.toLowerCase()}@student.edu`;
    const username = cols[3] || studentId.toLowerCase();
    if (name && studentId) {
      students.push({ name, studentId, email, username });
    }
  }
  return students;
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
