import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { Employee, BatchImportResult, QR_BASE_URL } from '@/types';
import { validateBatchRow, generateId } from '@/lib/schemas';

export async function parseBatchFile(file: File): Promise<BatchImportResult> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const rows: Record<string, unknown>[] = [];

  if (extension === 'csv') {
    const text = await file.text();
    const result = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });
    rows.push(...result.data as Record<string, unknown>[]);
  } else if (extension === 'xlsx' || extension === 'xls') {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer);
    const sheetName = workbook.SheetNames[0] ?? '';
    if (!sheetName) throw new Error('File Excel tidak memiliki sheet');
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) throw new Error('Sheet tidak ditemukan');
    const data = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
    rows.push(...(data as Record<string, unknown>[]));
  } else {
    throw new Error('Format file tidak didukung. Gunakan CSV atau XLSX.');
  }

  const valid: Employee[] = [];
  const invalid: BatchImportResult['invalid'] = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-based + header
    const fullName = String(row.full_name ?? row['Nama Lengkap'] ?? row.nama ?? row.name ?? '').trim().split(/\s+/);
    const employeeId = String(row.employee_id ?? row['ID Karyawan'] ?? row.employeeId ?? row.nik ?? row.id ?? '').trim();
    const normalized = {
      first_name: row.first_name ?? row['Nama Depan'] ?? row.firstName ?? fullName.shift() ?? '',
      last_name: row.last_name ?? row['Nama Belakang'] ?? row.lastName ?? fullName.join(' '),
      role_title: row.role_title ?? row['Jabatan'] ?? row.roleTitle ?? '',
      division: row.division ?? row['Divisi'] ?? row.role_title ?? row['Jabatan'] ?? '',
      employee_id: employeeId,
      email: row.email ?? row['Email Resmi'] ?? row['Email'] ?? '',
      phone: row.phone ?? row['Nomor Telepon'] ?? row['Telepon'] ?? '',
      qr_value: row.qr_value ?? row['Nilai QR'] ?? row.qrValue ?? (employeeId ? `${QR_BASE_URL}/${employeeId}` : ''),
    };

    const validation = validateBatchRow(normalized, rowNumber);
    if (validation.success) {
      const now = Date.now();
      valid.push({
        id: generateId(),
        ...validation.data,
        photo_url: '',
        createdAt: now,
        updatedAt: now,
      });
    } else {
      invalid.push({
        row: validation.row,
        data: validation.data,
        errors: validation.errors,
      });
    }
  });

  return {
    valid,
    invalid,
    summary: {
      total: rows.length,
      valid: valid.length,
      invalid: invalid.length,
    },
  };
}

export function generateTemplateCSV(): string {
  const headers = ['employee_id', 'first_name', 'last_name', 'role_title', 'division', 'email', 'phone', 'qr_value'];
  const sampleRows = [
    ['TL-001', 'Ahmad', 'Fauzi', 'Tour Leader', 'Tour Leader', 'ahmad.fauzi@bilafiah.com', '', `${QR_BASE_URL}/TL-001`],
    ['MT-001', 'Siti', 'Rahma', 'Muthawif', 'Muthawif', 'siti.rahma@bilafiah.com', '', `${QR_BASE_URL}/MT-001`],
    ['SO-001', 'Budi', 'Santoso', 'Staff Operasional', 'Staff Operasional', 'budi.santoso@bilafiah.com', '', `${QR_BASE_URL}/SO-001`],
    ['MK-001', 'Dewi', 'Lestari', 'Marketing', 'Marketing', 'dewi.lestari@bilafiah.com', '', `${QR_BASE_URL}/MK-001`],
    ['DR-001', 'Hendra', 'Wijaya', 'Direksi', 'Direksi', 'hendra.wijaya@bilafiah.com', '', `${QR_BASE_URL}/DR-001`],
  ];
  return [headers, ...sampleRows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
}

export function downloadTemplateCSV(): void {
  const csv = generateTemplateCSV();
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'bilafiah-id-card-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadTemplateXLSX(): void {
  const ws = XLSX.utils.json_to_sheet([
    { employee_id: 'TL-001', first_name: 'Ahmad', last_name: 'Fauzi', role_title: 'Tour Leader', division: 'Tour Leader', email: 'ahmad.fauzi@bilafiah.com', phone: '', qr_value: `${QR_BASE_URL}/TL-001` },
    { employee_id: 'MT-001', first_name: 'Siti', last_name: 'Rahma', role_title: 'Muthawif', division: 'Muthawif', email: 'siti.rahma@bilafiah.com', phone: '', qr_value: `${QR_BASE_URL}/MT-001` },
    { employee_id: 'SO-001', first_name: 'Budi', last_name: 'Santoso', role_title: 'Staff Operasional', division: 'Staff Operasional', email: 'budi.santoso@bilafiah.com', phone: '', qr_value: `${QR_BASE_URL}/SO-001` },
    { employee_id: 'MK-001', first_name: 'Dewi', last_name: 'Lestari', role_title: 'Marketing', division: 'Marketing', email: 'dewi.lestari@bilafiah.com', phone: '', qr_value: `${QR_BASE_URL}/MK-001` },
    { employee_id: 'DR-001', first_name: 'Hendra', last_name: 'Wijaya', role_title: 'Direksi', division: 'Direksi', email: 'hendra.wijaya@bilafiah.com', phone: '', qr_value: `${QR_BASE_URL}/DR-001` },
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  XLSX.writeFile(wb, 'bilafiah-id-card-template.xlsx');
}
