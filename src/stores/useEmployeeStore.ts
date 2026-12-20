import { create } from 'zustand';
import type { Employee, EmployeeInput, Division } from '@/types';
import type { Database } from '@/types/database';
import { getSupabaseClient } from '@/lib/supabase';
import { removeAssetPaths, signAssetPaths } from '@/lib/supabaseStorage';

type EmployeeRow = Database['public']['Tables']['employees']['Row'];
type EmployeeInsert = Database['public']['Tables']['employees']['Insert'];

interface EmployeeState {
  employees: Employee[];
  selectedIds: string[];
  isImportModalOpen: boolean;
  importPreview: { valid: Employee[]; invalid: unknown[] } | null;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  fetchEmployees: () => Promise<void>;
  addEmployee: (input: EmployeeInput) => Promise<Employee>;
  updateEmployee: (id: string, input: EmployeeInput) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  deleteSelected: () => Promise<void>;
  bulkImportEmployees: (employees: Employee[]) => Promise<number>;
  selectEmployee: (id: string, selected: boolean) => void;
  selectAll: (selected: boolean) => void;
  clearSelection: () => void;
  openImportModal: (preview: { valid: Employee[]; invalid: unknown[] }) => void;
  closeImportModal: () => void;
  confirmImport: () => Promise<number>;
  getEmployee: (id: string) => Employee | undefined;
  getEmployeesByDivision: (division: Division) => Employee[];
  clearCloudState: () => void;
}

function rowToEmployee(row: EmployeeRow, signedPhotoUrl = ''): Employee {
  return {
    id: row.id,
    employee_id: row.employee_id,
    first_name: row.first_name,
    last_name: row.last_name,
    role_title: row.role_title,
    division: row.division,
    email: row.email,
    phone: row.phone,
    qr_value: row.qr_value,
    photo_url: row.photo_url ?? '',
    photo_preview_url: signedPhotoUrl,
    createdAt: Date.parse(row.created_at),
    updatedAt: Date.parse(row.updated_at),
  };
}

async function rowsToEmployees(rows: EmployeeRow[]): Promise<Employee[]> {
  const photoPaths = rows.map((row) => row.photo_url ?? '').filter(Boolean);
  const signedUrls = await signAssetPaths(photoPaths);
  return rows.map((row) => rowToEmployee(row, signedUrls.get(row.photo_url ?? '') ?? ''));
}

function toEmployeeInsert(input: EmployeeInput, id?: string): EmployeeInsert {
  const employeeId = input.employee_id?.trim();
  const qrValue = input.qr_value?.trim();
  return {
    ...(id ? { id } : {}),
    ...(employeeId ? { employee_id: employeeId } : {}),
    first_name: input.first_name.trim(),
    last_name: input.last_name.trim(),
    role_title: input.role_title.trim(),
    division: input.division.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    ...(qrValue ? { qr_value: qrValue } : {}),
    photo_url: input.photo_url || null,
  } as EmployeeInsert;
}

export const useEmployeeStore = create<EmployeeState>((set, get) => ({
  employees: [],
  selectedIds: [],
  isImportModalOpen: false,
  importPreview: null,
  isLoading: false,
  isSaving: false,
  error: null,

  fetchEmployees: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await getSupabaseClient()
        .from('employees')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;

      const employees = await rowsToEmployees(data ?? []);
      set((state) => ({
        employees,
        selectedIds: state.selectedIds.filter((id) => employees.some((employee) => employee.id === id)),
        isLoading: false,
        error: null,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memuat data karyawan dari Supabase.';
      set({ isLoading: false, error: message });
      throw new Error(message);
    }
  },

  addEmployee: async (input) => {
    set({ isSaving: true, error: null });
    try {
      const { data, error } = await getSupabaseClient()
        .from('employees')
        .insert(toEmployeeInsert(input))
        .select('*')
        .single();
      if (error) throw error;

      const employee = (await rowsToEmployees([data]))[0];
      if (!employee) throw new Error('Supabase tidak mengembalikan data karyawan yang disimpan.');
      set((state) => ({
        employees: [employee, ...state.employees.filter((item) => item.id !== employee.id)],
        isSaving: false,
      }));
      return employee;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menyimpan karyawan ke Supabase.';
      set({ isSaving: false, error: message });
      throw new Error(message);
    }
  },

  updateEmployee: async (id, input) => {
    const previous = get().employees.find((employee) => employee.id === id);
    if (!previous) throw new Error('Data karyawan yang akan diperbarui tidak ditemukan.');
    set({ isSaving: true, error: null });
    try {
      const { data, error } = await getSupabaseClient()
        .from('employees')
        .update({ ...toEmployeeInsert(input), updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;

      const employee = (await rowsToEmployees([data]))[0];
      if (!employee) throw new Error('Supabase tidak mengembalikan data karyawan yang diperbarui.');
      set((state) => ({
        employees: state.employees.map((item) => item.id === id ? employee : item),
        isSaving: false,
      }));

      if (previous.photo_url && previous.photo_url !== employee.photo_url) {
        try {
          await removeAssetPaths([previous.photo_url]);
        } catch (error) {
          throw new Error(`Data karyawan berhasil diperbarui, tetapi foto lama gagal dihapus: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memperbarui data karyawan di Supabase.';
      set({ isSaving: false, error: message });
      throw new Error(message);
    }
  },

  deleteEmployee: async (id) => {
    const employee = get().employees.find((item) => item.id === id);
    if (!employee) throw new Error('Data karyawan yang akan dihapus tidak ditemukan.');
    set({ isSaving: true, error: null });
    try {
      const { error } = await getSupabaseClient().from('employees').delete().eq('id', id);
      if (error) throw error;
      set((state) => ({
        employees: state.employees.filter((item) => item.id !== id),
        selectedIds: state.selectedIds.filter((selectedId) => selectedId !== id),
      }));
      if (employee.photo_url) {
        try {
          await removeAssetPaths([employee.photo_url]);
        } catch (error) {
          throw new Error(`Data karyawan berhasil dihapus, tetapi foto gagal dihapus: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
        }
      }
      set({ isSaving: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menghapus karyawan atau foto dari Supabase.';
      set({ isSaving: false, error: message });
      throw new Error(message);
    }
  },

  deleteSelected: async () => {
    const selectedIds = get().selectedIds;
    if (selectedIds.length === 0) return;
    const selected = get().employees.filter((employee) => selectedIds.includes(employee.id));
    set({ isSaving: true, error: null });
    try {
      const { error } = await getSupabaseClient()
        .from('employees')
        .delete()
        .in('id', selectedIds);
      if (error) throw error;
      set((state) => ({
        employees: state.employees.filter((employee) => !selectedIds.includes(employee.id)),
        selectedIds: [],
      }));
      try {
        await removeAssetPaths(selected.map((employee) => employee.photo_url));
      } catch (error) {
        throw new Error(`Data karyawan berhasil dihapus, tetapi sebagian foto gagal dihapus: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
      }
      set({ isSaving: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal menghapus data karyawan terpilih.';
      set({ isSaving: false, error: message });
      throw new Error(message);
    }
  },

  bulkImportEmployees: async (employees) => {
    if (employees.length === 0) return 0;
    set({ isSaving: true, error: null });
    let imported: Employee[] = [];
    try {
      const client = getSupabaseClient();
      for (let offset = 0; offset < employees.length; offset += 200) {
        const batch = employees.slice(offset, offset + 200);
        const { data, error } = await client
          .from('employees')
          .insert(batch.map((employee) => toEmployeeInsert(employee, employee.id)))
          .select('*');
        if (error) {
          if (imported.length > 0) {
            const merged = [...imported, ...get().employees];
            set({
              employees: merged,
              isImportModalOpen: false,
              importPreview: null,
            });
            throw new Error(`${imported.length} data berhasil disimpan sebelum batch berikutnya gagal: ${error.message}`);
          }
          throw error;
        }
        imported = [...imported, ...(await rowsToEmployees(data ?? []))];
      }

      set((state) => ({
        employees: [...imported, ...state.employees],
        isSaving: false,
        isImportModalOpen: false,
        importPreview: null,
      }));
      return imported.length;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal mengimpor data ke Supabase.';
      set({ isSaving: false, error: message });
      throw new Error(message);
    }
  },

  selectEmployee: (id, selected) => {
    set((state) => ({
      selectedIds: selected
        ? [...new Set([...state.selectedIds, id])]
        : state.selectedIds.filter((selectedId) => selectedId !== id),
    }));
  },

  selectAll: (selected) => {
    set({ selectedIds: selected ? get().employees.map((employee) => employee.id) : [] });
  },

  clearSelection: () => set({ selectedIds: [] }),

  openImportModal: (preview) => set({ isImportModalOpen: true, importPreview: preview }),
  closeImportModal: () => set({ isImportModalOpen: false, importPreview: null }),

  confirmImport: async () => {
    const preview = get().importPreview;
    if (!preview) return 0;
    return get().bulkImportEmployees(preview.valid);
  },

  getEmployee: (id) => get().employees.find((employee) => employee.id === id),
  getEmployeesByDivision: (division) => get().employees.filter((employee) => employee.division === division),
  clearCloudState: () => set({
    employees: [],
    selectedIds: [],
    isImportModalOpen: false,
    importPreview: null,
    isLoading: false,
    isSaving: false,
    error: null,
  }),
}));
