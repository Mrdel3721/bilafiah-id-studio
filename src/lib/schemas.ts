import { z } from 'zod';
export const EmployeeInputSchema = z.object({
  employee_id: z.string().trim().max(32, 'ID karyawan terlalu panjang').optional().default(''),
  first_name: z.string().trim().min(1, 'Nama depan wajib diisi').max(40, 'Nama depan terlalu panjang'),
  last_name: z.string().trim().min(1, 'Nama belakang wajib diisi').max(60, 'Nama belakang terlalu panjang'),
  role_title: z.string().trim().min(1, 'Jabatan wajib diisi').max(48, 'Jabatan terlalu panjang'),
  division: z.string().trim().min(1, 'Divisi wajib dipilih').max(60, 'Nama divisi terlalu panjang'),
  email: z.string().trim().refine(
    (value) => value === '' || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.toLowerCase().endsWith('@bilafiah.com')),
    'Gunakan email resmi @bilafiah.com'
  ).default(''),
  phone: z.string().trim().max(30, 'Nomor telepon terlalu panjang').default(''),
  qr_value: z.string().trim().max(2048, 'Nilai QR terlalu panjang').optional().default(''),
  photo_url: z.string().max(2048, 'Path foto terlalu panjang').optional().default(''),
});

export type EmployeeInput = z.infer<typeof EmployeeInputSchema>;

export const EmployeeSchema = EmployeeInputSchema.extend({
  id: z.string().uuid(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export const BatchImportRowSchema = EmployeeInputSchema.omit({ photo_url: true });

export type BatchImportRow = z.infer<typeof BatchImportRowSchema>;

export const ExportOptionsSchema = z.object({
  format: z.enum(['png', 'pdf']),
  dpi: z.number().int().min(150).max(600).default(300),
  includeCropMarks: z.boolean().default(false),
  layout: z.enum(['single', 'a4-grid-8', 'a4-grid-10']).default('single'),
});

export type ExportOptions = z.infer<typeof ExportOptionsSchema>;

export function validateEmployee(input: unknown): { success: true; data: EmployeeInput } | { success: false; errors: string[]; fieldErrors: Partial<Record<keyof EmployeeInput, string>> } {
  const result = EmployeeInputSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data };
  const fieldErrors: Partial<Record<keyof EmployeeInput, string>> = {};
  for (const [field, messages] of Object.entries(result.error.flatten().fieldErrors)) {
    if (messages?.[0]) fieldErrors[field as keyof EmployeeInput] = messages[0];
  }
  return { success: false, errors: result.error.errors.map((e) => e.message), fieldErrors };
}

export function validateBatchRow(row: Record<string, unknown>, rowIndex: number) {
  const result = BatchImportRowSchema.safeParse(row);
  if (result.success) {
    return { success: true as const, data: { ...result.data, rowIndex } };
  }
  return {
    success: false as const,
    row: rowIndex,
    data: row,
    errors: result.error.errors.map((e) => e.message),
  };
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
}
