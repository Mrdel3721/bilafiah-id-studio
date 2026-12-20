export type Division =
  | 'Tour Leader'
  | 'Muthawif'
  | 'Staff Operasional'
  | 'Marketing'
  | 'Direksi';

export interface Employee {
  id: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  role_title: string;
  division: string;
  email: string;
  phone: string;
  qr_value: string;
  photo_url: string;
  photo_preview_url?: string;
  createdAt: number;
  updatedAt: number;
}

export interface EmployeeInput {
  employee_id: string;
  first_name: string;
  last_name: string;
  role_title: string;
  division: string;
  email: string;
  phone: string;
  qr_value: string;
  photo_url: string;
}

export function getEmployeeFullName(employee: Pick<EmployeeInput, 'first_name' | 'last_name'>): string {
  return [employee.first_name, employee.last_name].filter(Boolean).join(' ');
}

export interface CardData {
  employeeId: string;
  front: string; // data URL
  back: string; // data URL
  generatedAt: number;
}

export interface CardDimensions {
  widthMm: number;
  heightMm: number;
  dpi: number;
  widthPx: number;
  heightPx: number;
}

export interface ExportOptions {
  format: 'png' | 'pdf';
  dpi: number;
  includeCropMarks: boolean;
  layout: 'single' | 'a4-grid-8' | 'a4-grid-10';
}

export interface BatchImportResult {
  valid: Employee[];
  invalid: { row: number; data: Record<string, unknown>; errors: string[] }[];
  summary: { total: number; valid: number; invalid: number };
}

export const DIVISIONS: Division[] = [
  'Tour Leader',
  'Muthawif',
  'Staff Operasional',
  'Marketing',
  'Direksi',
];

export const CARD_DIMENSIONS: CardDimensions = {
  widthMm: 54,
  heightMm: 85.6,
  dpi: 300,
  widthPx: Math.round((54 / 25.4) * 300), // 638 px
  heightPx: Math.round((85.6 / 25.4) * 300), // 1011 px
};

export const QR_BASE_URL = 'https://bilafiah.com';
