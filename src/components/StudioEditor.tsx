import { useState, useRef, useCallback, useEffect } from 'react';
import { Employee, EmployeeInput, QR_BASE_URL, DIVISIONS, getEmployeeFullName } from '@/types';
import { EmployeeInputSchema, validateEmployee } from '@/lib/schemas';
import { GlassCard, GlassButton, GlassInput, GlassSelect, GlassModal, GlassBadge } from '@/components/ui/GlassComponents';
import { ImageCropModal } from '@/components/ui/ImageCropModal';
import { CardPreview3D } from '@/components/cards/CardPreview3D';
import { DEFAULT_TRAVEL_IDENTITY, loadTravelIdentity, TRAVEL_LOGO_URL, type TravelIdentity } from '@/lib/travelIdentity';
import { useEmployeeStore } from '@/stores/useEmployeeStore';
import { getSupabaseClient } from '@/lib/supabase';
import { ensureBrandingAssets, removeAssetPaths, uploadAsset } from '@/lib/supabaseStorage';
import { cleanupReplacedCompanyLogo, fetchCompanySettings, saveCompanySettings } from '@/lib/companySettings';
import { recordPrintLog } from '@/lib/printLogs';
import { cn } from '@/utils/cn';
import {
  User, IdCard, Camera, Download, FileText, Upload, ChevronLeft,
  AlertCircle, CheckCircle, Image, Trash2, Edit, Plus, Search, Settings, MapPin, Phone,
  LayoutDashboard, Database, RotateCw, Printer, Users, LogOut
} from 'lucide-react';

interface StudioEditorProps {
  sessionEmail: string;
  onSignOut: () => Promise<void>;
}

const DIVISION_OPTIONS = DIVISIONS.map((division) => ({ value: division, label: division }));

function generateEmployeeId(employees: Employee[], year = new Date().getFullYear()): string {
  const prefix = `BTF-${year}-`;
  const highestNumber = employees.reduce((highest, employee) => {
    const match = employee.employee_id.match(new RegExp(`^BTF-${year}-(\\d+)$`, 'i'));
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `${prefix}${String(highestNumber + 1).padStart(3, '0')}`;
}

function verificationUrl(employeeId: string): string {
  return employeeId ? `${QR_BASE_URL}/${employeeId}` : '';
}

export function StudioEditor({ sessionEmail: _sessionEmail, onSignOut }: StudioEditorProps) {
  const {
    employees,
    selectedIds,
    fetchEmployees,
    isLoading,
    isSaving,
    error: storeError,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    deleteSelected,
    selectEmployee,
    openImportModal,
    confirmImport,
    bulkImportEmployees,
    closeImportModal,
    isImportModalOpen,
    importPreview,
    getEmployee,
    clearCloudState,
  } = useEmployeeStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'studio' | 'database'>('studio');
  const [employeesLoaded, setEmployeesLoaded] = useState(false);
  const [employeeIdManuallyEdited, setEmployeeIdManuallyEdited] = useState(false);
  const [formData, setFormData] = useState<EmployeeInput>({
    first_name: '',
    last_name: '',
    role_title: 'Staff Operasional',
    employee_id: '',
    division: 'Staff Operasional',
    email: '',
    phone: '',
    qr_value: '',
    photo_url: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof EmployeeInput, string>>>({});
  const [showBack, setShowBack] = useState(false);
  const [cropModal, setCropModal] = useState<{ isOpen: boolean; editing: boolean }>({ isOpen: false, editing: false });
  const [exportLoading, setExportLoading] = useState<'png' | 'pdf' | 'a4' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDivision, setFilterDivision] = useState('all');
  const [travelIdentity, setTravelIdentity] = useState<TravelIdentity>(loadTravelIdentity);
  const [identityDraft, setIdentityDraft] = useState<TravelIdentity>(travelIdentity);
  const [identityModalOpen, setIdentityModalOpen] = useState(false);
  const [identityError, setIdentityError] = useState('');
  const [identitySaving, setIdentitySaving] = useState(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [cropSource, setCropSource] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const batchFileInputRef = useRef<HTMLInputElement>(null);
  const pendingPhotoPathsRef = useRef<string[]>([]);
  const pendingBrandingPathsRef = useRef<string[]>([]);
  const frontCardRef = useRef<HTMLDivElement>(null);
  const backCardRef = useRef<HTMLDivElement>(null);

  const divisionOptions = [...new Set(employees.map((employee) => employee.division).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'id'))
    .map((division) => ({ value: division, label: division }));

  const filteredEmployees = employees
    .filter((emp: Employee) => {
      const query = searchQuery.toLowerCase();
      if (query && !getEmployeeFullName(emp).toLowerCase().includes(query) && !emp.employee_id.toLowerCase().includes(query) && !emp.email.toLowerCase().includes(query) && !emp.phone.toLowerCase().includes(query)) {
        return false;
      }
      if (filterDivision !== 'all' && emp.division !== filterDivision) return false;
      return true;
    })
    .sort((a: Employee, b: Employee) => getEmployeeFullName(a).localeCompare(getEmployeeFullName(b), 'id'));
  const allFilteredSelected = filteredEmployees.length > 0 && filteredEmployees.every((employee) => selectedIds.includes(employee.id));

  const currentEmployee = editingId ? getEmployee(editingId) : null;
  const isEditing = !!editingId;
  const cardLogoUrl = travelIdentity.logoDataUrl || TRAVEL_LOGO_URL;
  const previewEmployee: Employee = {
    ...(currentEmployee ?? { id: 'preview', createdAt: 0, updatedAt: 0 }),
    ...formData,
    photo_preview_url: photoPreviewUrl,
  };

  const closeIdentitySettings = () => {
    setIdentityModalOpen(false);
    setIdentityDraft(travelIdentity);
    setIdentityError('');
    const cleanupPaths = pendingBrandingPathsRef.current.filter((path) => path !== travelIdentity.logoPath);
    pendingBrandingPathsRef.current = [];
    void removeAssetPaths(cleanupPaths).catch((error: unknown) => {
      notify('error', error instanceof Error ? error.message : 'Logo sementara gagal dihapus dari Storage.');
    });
  };

  useEffect(() => {
    let active = true;
    const reportError = (error: unknown) => {
      if (active) setNotification({ type: 'error', message: error instanceof Error ? error.message : 'Gagal menyinkronkan data dengan Supabase.' });
    };

    void fetchEmployees()
      .then(() => {
        if (active) setEmployeesLoaded(true);
      })
      .catch(reportError);
    void fetchCompanySettings().then((identity) => {
      if (active) {
        setTravelIdentity(identity);
        setIdentityDraft(identity);
      }
    }).catch(reportError);
    void ensureBrandingAssets().catch(reportError);

    const client = getSupabaseClient();
    const channel = client.channel('bilafiah-studio-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, () => {
        void fetchEmployees().catch(reportError);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'company_settings' }, () => {
        void fetchCompanySettings().then((identity) => {
          if (active) {
            setTravelIdentity(identity);
            setIdentityDraft(identity);
          }
        }).catch(reportError);
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          reportError(new Error('Realtime Supabase tidak tersambung; data tetap dapat dimuat ulang secara manual.'));
        }
      });
    const signedUrlRefresh = window.setInterval(() => {
      void fetchEmployees().catch(reportError);
      void fetchCompanySettings().then((identity) => {
        if (active) {
          setTravelIdentity(identity);
          setIdentityDraft(identity);
        }
      }).catch(reportError);
    }, 45 * 60 * 1000);

    return () => {
      active = false;
      window.clearInterval(signedUrlRefresh);
      void client.removeChannel(channel);
    };
  }, [fetchEmployees]);

  useEffect(() => {
    if (!employeesLoaded || editingId || employeeIdManuallyEdited) return;
    const employeeId = generateEmployeeId(employees);
    setFormData((previous) => previous.employee_id === employeeId ? previous : ({
      ...previous,
      employee_id: employeeId,
      qr_value: verificationUrl(employeeId),
    }));
  }, [employees, employeesLoaded, editingId, employeeIdManuallyEdited]);

  useEffect(() => {
    if (!notification) return;
    const timeout = window.setTimeout(() => setNotification(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  const validateField = useCallback((name: keyof EmployeeInput, value: string) => {
    const result = EmployeeInputSchema.shape[name].safeParse(value);
    setErrors((prev) => ({ ...prev, [name]: result.success ? undefined : result.error.errors[0]?.message }));
  }, []);

  const notify = (type: 'success' | 'error', message: string) => setNotification({ type, message });

  const cleanupUnusedPhotoUploads = async (keepPath = '') => {
    const referencedPaths = new Set(useEmployeeStore.getState().employees.map((employee) => employee.photo_url));
    const removable = pendingPhotoPathsRef.current.filter((path) => path !== keepPath && !referencedPaths.has(path));
    pendingPhotoPathsRef.current = pendingPhotoPathsRef.current.filter((path) => !removable.includes(path));
    await removeAssetPaths(removable);
  };

  const handleChange = (name: keyof EmployeeInput, value: string | undefined) => {
    const val = value ?? '';
    if (name === 'employee_id') setEmployeeIdManuallyEdited(true);
    setFormData((prev) => ({
      ...prev,
      [name]: val,
      ...(name === 'employee_id'
        ? { qr_value: verificationUrl(val) }
        : {}),
    }));
    validateField(name, val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateEmployee(formData);
    if (!result.success) {
      setErrors(result.fieldErrors);
      return;
    }
    try {
      if (isEditing && editingId) {
        await updateEmployee(editingId, result.data);
        await cleanupUnusedPhotoUploads(formData.photo_url);
        pendingPhotoPathsRef.current = [];
        notify('success', 'Data karyawan berhasil diperbarui di Supabase.');
        resetForm(false);
      } else {
        const created = await addEmployee(result.data);
        await cleanupUnusedPhotoUploads(formData.photo_url);
        pendingPhotoPathsRef.current = [];
        handleEdit(created);
        notify('success', `Karyawan berhasil disimpan ke Supabase (${created.employee_id}).`);
      }
    } catch (error) {
      const savedEmployee = editingId ? useEmployeeStore.getState().getEmployee(editingId) : undefined;
      if (savedEmployee?.photo_url === formData.photo_url) {
        await cleanupUnusedPhotoUploads(formData.photo_url);
        pendingPhotoPathsRef.current = [];
        resetForm(false);
      }
      notify('error', error instanceof Error ? error.message : 'Gagal menyimpan data karyawan.');
    }
  };

  const handleEdit = (emp: Employee) => {
    setEditingId(emp.id);
    setFormData({
      first_name: emp.first_name,
      last_name: emp.last_name,
      role_title: emp.role_title,
      employee_id: emp.employee_id,
      division: emp.division,
      email: emp.email,
      phone: emp.phone,
      qr_value: emp.qr_value,
      photo_url: emp.photo_url,
    });
    setPhotoPreviewUrl(emp.photo_preview_url || '');
    setErrors({});
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Hapus karyawan ini?')) {
      try {
        await deleteEmployee(id);
        notify('success', 'Data karyawan dan foto terkait berhasil dihapus.');
        if (editingId === id) resetForm();
      } catch (error) {
        notify('error', error instanceof Error ? error.message : 'Gagal menghapus karyawan.');
      }
    }
  };

  const resetForm = (cleanupUploads = true) => {
    if (cleanupUploads) {
      void cleanupUnusedPhotoUploads().catch((error: unknown) => {
        notify('error', error instanceof Error ? error.message : 'Foto sementara gagal dihapus dari Storage.');
      });
    }
    setEditingId(null);
    setEmployeeIdManuallyEdited(false);
    const employeeId = generateEmployeeId(useEmployeeStore.getState().employees);
    setFormData({
      first_name: '',
      last_name: '',
      role_title: 'Staff Operasional',
      employee_id: employeeId,
      division: 'Staff Operasional',
      email: '',
      phone: '',
      qr_value: verificationUrl(employeeId),
      photo_url: '',
    });
    setPhotoPreviewUrl('');
    setErrors({});
  };

  const handlePhotoSelect = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      notify('error', 'Foto harus berupa PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('error', 'Ukuran foto maksimal 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setCropModal({ isOpen: true, editing: Boolean(formData.photo_url) });
      setCropSource(typeof event.target?.result === 'string' ? event.target.result : '');
    };
    reader.onerror = () => notify('error', 'File foto gagal dibaca.');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCropConfirm = async (result: { blob: Blob; width: number; height: number }) => {
    try {
      const { data: userData, error: userError } = await getSupabaseClient().auth.getUser();
      if (userError) throw userError;
      if (!userData.user) throw new Error('Sesi login tidak valid. Silakan masuk kembali.');
      if (!result.blob.size || result.blob.type !== 'image/png') throw new Error('Hasil crop bukan file PNG yang valid.');
      const file = new File([result.blob], 'employee-photo.png', { type: 'image/png' });
      const uploaded = await uploadAsset(file, 'photos', userData.user.id);
      pendingPhotoPathsRef.current.push(uploaded.path);
      setFormData((previous) => ({ ...previous, photo_url: uploaded.path }));
      setPhotoPreviewUrl(uploaded.signedUrl);
      setCropSource('');
      setCropModal({ isOpen: false, editing: false });
      notify('success', 'Foto berhasil diunggah ke Supabase Storage.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal mengunggah foto ke Supabase.';
      notify('error', message);
      throw new Error(message);
    }
  };

  const handleCropCancel = () => {
    setCropSource('');
    setCropModal({ isOpen: false, editing: false });
  };

  const handleExportPNG = async () => {
    if (!frontCardRef.current || !backCardRef.current) {
      notify('error', 'Pratinjau kartu belum siap diekspor.');
      return;
    }
    setExportLoading('png');
    try {
      const emp = currentEmployee || formData;
      const { exportSingleCardPNG } = await import('@/lib/export');
      const exportName = getEmployeeFullName(emp) || 'id_card';
      await exportSingleCardPNG(frontCardRef.current, backCardRef.current, exportName);
      try {
        await recordPrintLog({
          format: 'png',
          employeeIds: currentEmployee ? [currentEmployee.id] : [],
          fileName: `${exportName}_id_card_front.png`,
          metadata: { sides: ['front', 'back'], dpi: 300 },
        });
        notify('success', 'Kartu PNG berhasil diekspor dan dicatat di riwayat Supabase.');
      } catch (error) {
        notify('error', `Kartu PNG berhasil diekspor, tetapi riwayat gagal disimpan: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
      }
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Gagal mengekspor kartu ke PNG.');
    } finally {
      setExportLoading(null);
    }
  };

  const handleExportPDF = async () => {
    if (!frontCardRef.current || !backCardRef.current) {
      notify('error', 'Pratinjau kartu belum siap diekspor.');
      return;
    }
    setExportLoading('pdf');
    try {
      const emp = currentEmployee || formData;
      const { exportSingleCardPDF } = await import('@/lib/export');
      const exportName = getEmployeeFullName(emp) || 'id_card';
      await exportSingleCardPDF(frontCardRef.current, backCardRef.current, exportName);
      try {
        await recordPrintLog({
          format: 'pdf',
          employeeIds: currentEmployee ? [currentEmployee.id] : [],
          fileName: `${exportName}_id_card.pdf`,
          metadata: { sides: ['front', 'back'], dpi: 300 },
        });
        notify('success', 'Kartu PDF berhasil diekspor dan dicatat di riwayat Supabase.');
      } catch (error) {
        notify('error', `Kartu PDF berhasil diekspor, tetapi riwayat gagal disimpan: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
      }
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Gagal mengekspor kartu ke PDF.');
    } finally {
      setExportLoading(null);
    }
  };

  const handleExportA4 = async (layout: 'a4-grid-8' | 'a4-grid-10') => {
    setExportLoading('a4');
    try {
      const ids = selectedIds.length > 0 ? selectedIds : filteredEmployees.map((e: Employee) => e.id);
      const emps = ids.map((id: string) => getEmployee(id)).filter(Boolean) as Employee[];
      if (emps.length === 0) {
        notify('error', 'Pilih minimal satu karyawan untuk dicetak.');
        return;
      }
      const { exportA4GridPDF } = await import('@/lib/export');
      await exportA4GridPDF(emps, (id: string) => document.getElementById(`card-front-${id}`), (id: string) => document.getElementById(`card-back-${id}`), { format: 'pdf', dpi: 300, includeCropMarks: true, layout });
      try {
        await recordPrintLog({
          format: 'a4_pdf',
          employeeIds: emps.map((employee) => employee.id),
          metadata: { layout, employeeCount: emps.length, dpi: 300 },
        });
        notify('success', `Cetak massal ${emps.length} kartu berhasil dibuat dan dicatat.`);
      } catch (error) {
        notify('error', `PDF A4 berhasil dibuat, tetapi riwayat gagal disimpan: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
      }
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Gagal menyiapkan cetak massal A4.');
    } finally {
      setExportLoading(null);
    }
  };

  const handleBatchImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { parseBatchFile } = await import('@/lib/batch');
      const result = await parseBatchFile(file);
      if (result.summary.invalid > 0) {
        openImportModal({ valid: result.valid, invalid: result.invalid });
      } else if (result.valid.length > 0) {
        const importedCount = await bulkImportEmployees(result.valid);
        notify('success', `${importedCount} karyawan berhasil diimpor ke Supabase.`);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memproses file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadTemplate = async (format: 'csv' | 'xlsx') => {
    try {
      const batch = await import('@/lib/batch');
      if (format === 'csv') batch.downloadTemplateCSV();
      else batch.downloadTemplateXLSX();
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Gagal mengunduh template import.');
    }
  };

  const handleImportConfirm = async () => {
    try {
      const importedCount = await confirmImport();
      notify('success', `${importedCount} karyawan berhasil diimpor ke Supabase.`);
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Gagal mengimpor karyawan.');
    }
  };

  const handleIdentityLogoSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/svg+xml'].includes(file.type)) {
      setIdentityError('Logo harus berupa file PNG atau SVG.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setIdentityError('Ukuran logo maksimal 2MB.');
      return;
    }

    try {
      const { data: userData, error: userError } = await getSupabaseClient().auth.getUser();
      if (userError) throw userError;
      if (!userData.user) throw new Error('Sesi login tidak valid. Silakan masuk kembali.');
      const uploaded = await uploadAsset(file, 'branding', userData.user.id);
      pendingBrandingPathsRef.current.push(uploaded.path);
      setIdentityDraft((previous) => ({
        ...previous,
        logoDataUrl: uploaded.signedUrl,
        logoPath: uploaded.path,
      }));
      setIdentityError('');
      notify('success', 'Logo berhasil diunggah ke Supabase Storage.');
    } catch (error) {
      setIdentityError(error instanceof Error ? error.message : 'Gagal mengunggah logo ke Supabase.');
    }
  };

  const handleIdentitySave = async () => {
    setIdentitySaving(true);
    try {
      const previousLogoPath = travelIdentity.logoPath;
      const savedIdentity = await saveCompanySettings(identityDraft);
      setTravelIdentity(savedIdentity);
      setIdentityDraft(savedIdentity);
      setIdentityError('');
      setIdentityModalOpen(false);
      notify('success', 'Identitas perusahaan berhasil disimpan ke Supabase.');
      const unusedUploads = pendingBrandingPathsRef.current.filter((path) => path !== savedIdentity.logoPath);
      pendingBrandingPathsRef.current = [];
      try {
        await removeAssetPaths(unusedUploads);
      } catch (error) {
        notify('error', `Identitas tersimpan, tetapi logo sementara gagal dihapus: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
      }
      try {
        await cleanupReplacedCompanyLogo(previousLogoPath, savedIdentity.logoPath);
      } catch (error) {
        notify('error', `Identitas tersimpan, tetapi logo lama gagal dihapus: ${error instanceof Error ? error.message : 'kesalahan tidak diketahui'}`);
      }
    } catch (error) {
      setIdentityError(error instanceof Error ? error.message : 'Pengaturan identitas gagal disimpan.');
    } finally {
      setIdentitySaving(false);
    }
  };

  // Render hidden cards for A4 export
  const hiddenCards = employees.map((emp: Employee) => (
    <div key={emp.id} style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
      <div id={`card-front-${emp.id}`}><IDCardFront employee={emp} isPreview logoUrl={cardLogoUrl} /></div>
      <div id={`card-back-${emp.id}`}><IDCardBack employee={emp} isPreview travelIdentity={travelIdentity} /></div>
    </div>
  ));

  return (
    <div className="app-ambient min-h-screen overflow-x-hidden safe-top-pad safe-bottom-pad">
      {notification && (
        <div
          role={notification.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'fixed right-4 top-4 z-[70] max-w-lg rounded-2xl px-4 py-3 text-sm font-medium shadow-lg',
            notification.type === 'success' ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'bg-red-50 text-red-800 ring-1 ring-red-200'
          )}
        >
          {notification.message}
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-white/80 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src={travelIdentity.logoDataUrl || TRAVEL_LOGO_URL} alt="Bilafiah Travel" className="h-10 w-20 shrink-0 object-contain" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-navy-deep sm:text-xl">Bilafiah ID Studio</h1>
              <p className="hidden text-xs font-medium text-navy-slate sm:block">Employee credential designer</p>
            </div>
          </div>

          <nav className="order-3 w-full lg:order-2 lg:w-auto" aria-label="Mode utama">
            <div className="mx-auto flex w-fit items-center gap-1 rounded-full border border-white/90 bg-white/75 p-1 shadow-[0_8px_24px_rgba(11,25,44,0.08)] ring-1 ring-slate-900/5 backdrop-blur-xl" role="tablist" aria-label="Pilih area kerja">
              <button
                type="button"
                id="studio-tab"
                role="tab"
                aria-selected={activeTab === 'studio'}
                aria-controls="studio-panel"
                onClick={() => setActiveTab('studio')}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors sm:px-5',
                  activeTab === 'studio' ? 'bg-[#0B192C] text-white shadow-sm' : 'text-navy-slate hover:bg-white/80 hover:text-navy-deep'
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                Studio Desain
              </button>
              <button
                type="button"
                id="database-tab"
                role="tab"
                aria-selected={activeTab === 'database'}
                aria-controls="database-panel"
                onClick={() => setActiveTab('database')}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors sm:px-5',
                  activeTab === 'database' ? 'bg-[#0B192C] text-white shadow-sm' : 'text-navy-slate hover:bg-white/80 hover:text-navy-deep'
                )}
              >
                <Database className="h-4 w-4" />
                Database Karyawan
              </button>
            </div>
          </nav>

          <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
            <div className="hidden items-center gap-2 sm:flex">
              <GlassBadge variant="default"><Users className="mr-1 h-3.5 w-3.5" />{employees.length} Karyawan</GlassBadge>
              {selectedIds.length > 0 && <GlassBadge variant="division">{selectedIds.length} Dipilih</GlassBadge>}
            </div>
            <button
              type="button"
              onClick={() => {
                setIdentityDraft(travelIdentity);
                setIdentityError('');
                setIdentityModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/75 px-3 py-2 text-sm font-semibold text-navy-deep shadow-sm ring-1 ring-slate-900/5 transition hover:bg-white sm:px-4"
              aria-label="Pengaturan identitas travel"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Identitas Travel</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void onSignOut().then(() => clearCloudState()).catch((error: unknown) => notify('error', error instanceof Error ? error.message : 'Gagal keluar.'));
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/75 px-3 py-2 text-sm font-semibold text-navy-deep shadow-sm ring-1 ring-slate-900/5 transition hover:bg-white"
              aria-label="Keluar dari aplikasi"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:pt-10">
        {isLoading && (
          <div className="mb-5 rounded-2xl border border-white/90 bg-white/80 px-4 py-3 text-sm font-medium text-navy-deep shadow-sm" role="status">
            Memuat data karyawan dari Supabase…
          </div>
        )}
        {storeError && !notification && (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {storeError}
          </div>
        )}
        {activeTab === 'studio' ? (
          <section id="studio-panel" role="tabpanel" aria-labelledby="studio-tab" tabIndex={0} aria-label="Studio desain karyawan" className="mx-auto max-w-6xl outline-none">
            <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-champagne-dark">BILAFIAH TRAVEL · STUDIO</p>
                <h2 className="mt-1 text-3xl font-bold tracking-tight text-navy-deep">Rancang ID karyawan</h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-navy-slate">Atur informasi dan tinjau kartu identitas sebelum mengekspor versi siap cetak.</p>
              </div>
              <GlassBadge variant="default">CR80 · 54 × 85.6 mm</GlassBadge>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <GlassCard className="space-y-6 p-6 sm:p-8 lg:col-span-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-champagne-dark">{isEditing ? 'Perbarui data' : 'Data karyawan'}</p>
                    <h3 className="mt-1 flex items-center gap-2 text-xl font-bold text-navy-deep">
                      <User className="h-5 w-5 text-navy-deep/70" />
                      {isEditing ? 'Edit Karyawan' : 'Karyawan Baru'}
                    </h3>
                  </div>
                  {isEditing && (
                    <GlassButton variant="ghost" size="sm" onClick={() => resetForm()}>
                      <Plus className="h-4 w-4" /> Baru
                    </GlassButton>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <GlassInput
                      label="Nama Depan"
                      value={formData.first_name}
                      onChange={(e) => handleChange('first_name', e.target.value)}
                      error={errors.first_name}
                      placeholder="Contoh: Ahmad"
                      required
                    />
                    <GlassInput
                      label="Nama Belakang"
                      value={formData.last_name}
                      onChange={(e) => handleChange('last_name', e.target.value)}
                      error={errors.last_name}
                      placeholder="Contoh: Fauzi"
                      required
                    />
                  </div>
                  <GlassSelect
                    label="Divisi"
                    value={formData.division}
                    onChange={(e) => handleChange('division', e.target.value)}
                    error={errors.division}
                    options={DIVISION_OPTIONS}
                  />
                  <GlassInput
                    label="Jabatan / Teks Badge"
                    value={formData.role_title}
                    onChange={(e) => handleChange('role_title', e.target.value)}
                    error={errors.role_title}
                    placeholder="Contoh: الرئيس المدير"
                    required
                  />
                  {isEditing ? (
                    <div className="grid gap-5 sm:grid-cols-2">
                      <GlassInput
                        label="ID Karyawan"
                        type="text"
                        value={formData.employee_id}
                        readOnly
                        aria-readonly="true"
                      />
                      <GlassInput
                        label="Nilai QR / URL Verifikasi"
                        type="text"
                        value={formData.qr_value}
                        readOnly
                        aria-readonly="true"
                      />
                    </div>
                  ) : (
                    <div className="flex items-start gap-3 rounded-2xl border border-navy-deep/10 bg-navy-deep/[0.03] px-4 py-3 text-xs leading-relaxed text-navy-slate">
                      <IdCard className="mt-0.5 h-4 w-4 shrink-0 text-navy-deep" />
                      <span>
                        <strong className="font-semibold text-navy-deep">ID Karyawan &amp; QR Code diterbitkan otomatis</strong> oleh database Supabase saat data disimpan.
                      </span>
                    </div>
                  )}
                  <div className="grid gap-5 sm:grid-cols-2">
                    <GlassInput
                      label="Email Resmi"
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleChange('email', e.target.value)}
                      error={errors.email}
                      placeholder="nama@bilafiah.com"
                    />
                    <GlassInput
                      label="Nomor Telepon"
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => handleChange('phone', e.target.value)}
                      error={errors.phone}
                      placeholder="+62…"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-navy-deep">Foto Profil (Rasio 1:1)</label>
                    <div className="relative mx-auto w-fit">
                      <div className="flex h-56 w-56 items-center justify-center overflow-hidden rounded-[24px] border border-dashed border-navy-deep/20 bg-slate-900/[0.04] sm:h-64 sm:w-64">
                        {photoPreviewUrl ? (
                          <img src={photoPreviewUrl} alt="Preview foto" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center gap-2 p-4 text-center text-navy-slate">
                            <Camera className="h-9 w-9" />
                            <span className="text-sm font-medium">Pilih foto profil</span>
                            <span className="text-xs">Maks. 5MB · JPG/PNG</span>
                          </div>
                        )}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleFileChange}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        aria-label="Pilih foto profil"
                      />
                    </div>
                    {(photoPreviewUrl || formData.photo_url) && (
                      <div className="mt-3 flex justify-center gap-2">
                        <GlassButton variant="secondary" size="sm" type="button" onClick={handlePhotoSelect}>
                          <Image className="h-4 w-4" /> Ganti Foto
                        </GlassButton>
                        <GlassButton variant="ghost" size="sm" type="button" onClick={() => { handleChange('photo_url', ''); setPhotoPreviewUrl(''); }}>
                          <Trash2 className="h-4 w-4" /> Hapus
                        </GlassButton>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 border-t border-navy-deep/10 pt-5 sm:flex-row">
                    <GlassButton type="submit" className="flex-1" loading={isSaving}>
                      {isEditing ? 'Simpan Perubahan' : 'Tambah Karyawan'}
                    </GlassButton>
                    {isEditing && (
                      <GlassButton type="button" variant="ghost" onClick={() => resetForm()}>
                        <ChevronLeft className="h-4 w-4" /> Batal
                      </GlassButton>
                    )}
                  </div>
                </form>
              </GlassCard>

              <GlassCard className="flex min-w-0 flex-col items-center p-6 sm:p-8 lg:col-span-6">
                <div className="mb-6 w-full">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-champagne-dark">Pratinjau langsung</p>
                  <h3 className="mt-1 flex items-center gap-2 text-xl font-bold text-navy-deep">
                    <IdCard className="h-5 w-5 text-navy-deep/70" />
                    ID Card CR80
                  </h3>
                </div>

                <div className="flex min-h-[480px] w-full items-center justify-center rounded-[24px] border border-white/90 bg-white/45 px-4 py-8 shadow-inner ring-1 ring-slate-900/5 sm:min-h-[590px]">
                  <CardPreview3D
                    employee={previewEmployee}
                    showBack={showBack}
                    className="w-full max-w-[340px]"
                    logoUrl={cardLogoUrl}
                    travelIdentity={travelIdentity}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowBack((previous) => !previous)}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/90 bg-white/75 px-5 text-sm font-semibold text-navy-deep shadow-sm ring-1 ring-slate-900/5 transition hover:bg-white"
                  aria-label={showBack ? 'Lihat sisi depan kartu' : 'Lihat sisi belakang kartu'}
                >
                  <RotateCw className="h-4 w-4" />
                  {showBack ? 'Lihat Sisi Depan' : 'Lihat Sisi Belakang'}
                </button>

                <div className="mt-8 w-full border-t border-navy-deep/10 pt-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Download className="h-4 w-4 text-champagne-dark" />
                    <h4 className="text-sm font-bold text-navy-deep">Ekspor & Cetak</h4>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <GlassButton variant="primary" onClick={handleExportPNG} loading={exportLoading === 'png'} className="min-h-14 flex-col gap-1 py-2">
                      <span className="flex items-center gap-2"><Image className="h-4 w-4" /> PNG 300 DPI</span>
                      <span className="text-xs text-white/75">Depan & Belakang</span>
                    </GlassButton>
                    <GlassButton variant="primary" onClick={handleExportPDF} loading={exportLoading === 'pdf'} className="min-h-14 flex-col gap-1 py-2">
                      <span className="flex items-center gap-2"><FileText className="h-4 w-4" /> PDF Satuan</span>
                      <span className="text-xs text-white/75">Ukuran kartu CR80</span>
                    </GlassButton>
                    <GlassButton
                      variant="secondary"
                      onClick={() => handleExportA4('a4-grid-8')}
                      loading={exportLoading === 'a4'}
                      className="min-h-14 flex-col gap-1 py-2"
                      disabled={selectedIds.length === 0 && filteredEmployees.length === 0}
                    >
                      <span className="flex items-center gap-2"><Printer className="h-4 w-4" /> Cetak Massal A4 · 8</span>
                      <span className="text-xs text-navy-deep/70">Gunakan pilihan database</span>
                    </GlassButton>
                    <GlassButton
                      variant="secondary"
                      onClick={() => handleExportA4('a4-grid-10')}
                      loading={exportLoading === 'a4'}
                      className="min-h-14 flex-col gap-1 py-2"
                      disabled={selectedIds.length === 0 && filteredEmployees.length === 0}
                    >
                      <span className="flex items-center gap-2"><Printer className="h-4 w-4" /> Cetak Massal A4 · 10</span>
                      <span className="text-xs text-navy-deep/70">5 × 2 kartu per halaman</span>
                    </GlassButton>
                  </div>
                  <p className="mt-3 text-center text-xs text-navy-slate">Tanpa pilihan, kartu yang cocok dengan pencarian database akan dicetak.</p>
                </div>
              </GlassCard>
            </div>
          </section>
        ) : (
          <section id="database-panel" role="tabpanel" aria-labelledby="database-tab" tabIndex={0} aria-label="Database dan cetak massal karyawan" className="outline-none">
            <div className="mb-8 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p className="text-sm font-semibold text-champagne-dark">BILAFIAH TRAVEL · DIREKTORI</p>
                <h2 className="mt-1 text-3xl font-bold tracking-tight text-navy-deep">Database karyawan</h2>
                <p className="mt-2 text-sm text-navy-slate">Kelola profil, import data, dan siapkan cetak massal kartu identitas.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <GlassBadge variant="default"><Users className="mr-1 h-3.5 w-3.5" />{employees.length} Karyawan</GlassBadge>
                <GlassBadge variant="division">{filteredEmployees.length} Ditampilkan</GlassBadge>
                {selectedIds.length > 0 && <GlassBadge variant="success">{selectedIds.length} Dipilih</GlassBadge>}
              </div>
            </div>

            <GlassCard className="mb-6 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-deep">
                    <Search className="h-4 w-4 text-navy-slate" />Cari & filter karyawan
                  </h3>
                  <div className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_240px]">
                    <GlassInput
                      label="Pencarian"
                      placeholder="Cari nama, ID, atau email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      icon={<Search className="h-4 w-4" />}
                    />
                    <GlassSelect
                      label="Divisi"
                      value={filterDivision}
                      onChange={(e) => setFilterDivision(e.target.value)}
                      options={[{ value: 'all', label: 'Semua Divisi' }, ...divisionOptions]}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 xl:justify-end">
                  <input
                    ref={batchFileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleBatchImport}
                    className="sr-only"
                    aria-label="Pilih file CSV atau Excel"
                  />
                  <GlassButton variant="secondary" onClick={() => batchFileInputRef.current?.click()} loading={exportLoading !== null}>
                    <Upload className="h-4 w-4" /> Import CSV / Excel
                  </GlassButton>
                  <GlassButton variant="ghost" onClick={() => handleDownloadTemplate('csv')}>
                    <Download className="h-4 w-4" /> Template CSV
                  </GlassButton>
                  <GlassButton variant="ghost" onClick={() => handleDownloadTemplate('xlsx')}>
                    <Download className="h-4 w-4" /> Template Excel
                  </GlassButton>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3 border-t border-navy-deep/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2">
                  <GlassButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleExportA4('a4-grid-8')}
                    loading={exportLoading === 'a4'}
                    disabled={selectedIds.length === 0 && filteredEmployees.length === 0}
                  >
                    <Printer className="h-4 w-4" /> Cetak Massal A4 · Grid 8
                  </GlassButton>
                  <GlassButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleExportA4('a4-grid-10')}
                    loading={exportLoading === 'a4'}
                    disabled={selectedIds.length === 0 && filteredEmployees.length === 0}
                  >
                    <Printer className="h-4 w-4" /> Cetak Massal A4 · Grid 10
                  </GlassButton>
                </div>
                {selectedIds.length > 0 && (
                  <GlassButton variant="danger" size="sm" onClick={deleteSelected}>
                    <Trash2 className="h-4 w-4" /> Hapus Terpilih ({selectedIds.length})
                  </GlassButton>
                )}
              </div>
              <p className="mt-3 text-xs text-navy-slate">Cetak akan menggunakan pilihan yang dicentang, atau seluruh hasil filter jika belum ada pilihan.</p>
            </GlassCard>

            <GlassCard className="overflow-hidden p-0">
              <div className="flex flex-col gap-1 border-b border-navy-deep/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <h3 className="text-base font-bold text-navy-deep">Daftar Karyawan</h3>
                <p className="text-sm text-navy-slate">{filteredEmployees.length} dari {employees.length} karyawan</p>
              </div>
              <div className="max-w-full overflow-x-auto">
                <table className="w-full min-w-[980px] text-left" role="grid">
                  <thead className="bg-slate-900/[0.035]">
                    <tr className="border-b border-navy-deep/10">
                      <th className="w-12 px-4 py-4 text-center">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={(event) => filteredEmployees.forEach((employee) => selectEmployee(employee.id, event.target.checked))}
                          className="h-4 w-4 rounded border-navy-deep/30 text-navy-deep focus:ring-navy-deep/20"
                          aria-label="Pilih semua hasil filter"
                        />
                      </th>
                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-navy-slate">Foto</th>
                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-navy-slate">Nama</th>
                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-navy-slate">ID Karyawan</th>
                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-navy-slate">Jabatan / Divisi</th>
                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-navy-slate">Email / Telepon</th>
                      <th className="px-4 py-4 text-right text-xs font-semibold uppercase tracking-wider text-navy-slate">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-deep/[0.06]">
                    {filteredEmployees.map((employee) => (
                      <tr key={employee.id} className={cn('transition-colors hover:bg-white/60', selectedIds.includes(employee.id) && 'bg-[#C8B288]/10')}>
                        <td className="px-4 py-4 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(employee.id)}
                            onChange={(event) => selectEmployee(employee.id, event.target.checked)}
                            className="h-4 w-4 rounded border-navy-deep/30 text-navy-deep focus:ring-navy-deep/20"
                            aria-label={`Pilih ${getEmployeeFullName(employee)}`}
                          />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-white bg-slate-900/[0.04] ring-1 ring-slate-900/5">
                            {employee.photo_preview_url || employee.photo_url
                              ? <img src={employee.photo_preview_url || employee.photo_url} alt="" className="h-full w-full object-cover" />
                              : <User className="h-5 w-5 text-navy-slate/50" aria-hidden="true" />}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-semibold text-navy-deep">{getEmployeeFullName(employee)}</p>
                          <p className="mt-0.5 text-xs text-navy-slate">{employee.first_name} {employee.last_name}</p>
                        </td>
                        <td className="px-4 py-4 font-mono text-sm font-medium text-navy-deep">{employee.employee_id}</td>
                        <td className="px-4 py-4">
                          <GlassBadge variant="division">{employee.role_title}</GlassBadge>
                          <p className="mt-1 text-xs text-navy-slate">{employee.division}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm text-navy-deep/80">
                          <p>{employee.email || 'Belum diisi'}</p>
                          <p className="mt-1 text-xs text-navy-slate">{employee.phone || 'Telepon belum diisi'}</p>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => { handleEdit(employee); setActiveTab('studio'); }}
                              className="rounded-xl p-2 text-navy-slate transition hover:bg-white hover:text-navy-deep"
                              aria-label={`Edit ${getEmployeeFullName(employee)}`}
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(employee.id)}
                              className="rounded-xl p-2 text-navy-slate transition hover:bg-red-50 hover:text-red-600"
                              aria-label={`Hapus ${getEmployeeFullName(employee)}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredEmployees.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-16 text-center">
                          <div className="flex flex-col items-center gap-3 text-navy-slate">
                            <Users className="h-10 w-10 text-navy-slate/40" />
                            <p className="font-semibold text-navy-deep">Tidak ada karyawan ditemukan</p>
                            <p className="text-sm">Coba ubah kata pencarian atau filter divisi.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </section>
        )}
      </main>

      {/* Hidden offscreen stage for 300 DPI PNG & PDF export */}
      <div aria-hidden="true" style={{ position: 'fixed', left: '-9999px', top: 0, opacity: 1, pointerEvents: 'none' }}>
        {hiddenCards}
        <div className="pointer-events-none" style={{ width: 638, height: 1011 }}>
          <div ref={frontCardRef}>
            <IDCardFront employee={previewEmployee} logoUrl={cardLogoUrl} />
          </div>
          <div ref={backCardRef}>
            <IDCardBack employee={previewEmployee} travelIdentity={travelIdentity} />
          </div>
        </div>
      </div>

      {/* Modals */}
      <ImageCropModal
        isOpen={cropModal.isOpen}
        onClose={handleCropCancel}
        onConfirm={handleCropConfirm}
        src={cropSource || photoPreviewUrl}
        aspectRatio={1}
        title={cropModal.editing ? 'Edit Foto Profil' : 'Atur Foto Profil'}
      />

      <GlassModal
        isOpen={identityModalOpen}
        onClose={closeIdentitySettings}
        title="Identitas Bilafiah Travel"
        description="Informasi ini akan tampil pada sisi depan dan belakang seluruh kartu."
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="travel-logo" className="mb-2 block text-sm font-semibold text-navy-deep">Logo Resmi (PNG atau SVG transparan)</label>
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-navy-deep/10 bg-white">
                <img
                  src={identityDraft.logoDataUrl || TRAVEL_LOGO_URL}
                  alt="Pratinjau logo travel"
                  className="h-full w-full object-contain p-1"
                />
              </div>
              <div className="min-w-0 flex-1">
                <input
                  id="travel-logo"
                  type="file"
                  accept="image/png,image/svg+xml,.png,.svg"
                  onChange={handleIdentityLogoSelect}
                  className="sr-only"
                />
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="travel-logo"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0B192C]/90"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Pilih File Logo
                  </label>
                  <span className="max-w-[140px] truncate text-xs text-navy-slate">
                    {identityDraft.logoDataUrl ? 'Logo terpilih' : 'Belum ada file'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-navy-slate">Maksimal 2MB. Transparansi PNG/SVG dipertahankan.</p>
              </div>
            </div>
            {identityDraft.logoDataUrl && (
              <GlassButton
                type="button"
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => setIdentityDraft((previous) => ({ ...previous, logoDataUrl: '', logoPath: '' }))}
              >
                <Trash2 className="h-4 w-4" /> Hapus logo
              </GlassButton>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <GlassInput
              label="Nama PT Utama (Umroh / PPIU)"
              value={identityDraft.companyName}
              onChange={(event) => setIdentityDraft((previous) => ({ ...previous, companyName: event.target.value }))}
              placeholder="PT Junnah bil afiah"
              required
            />
            <GlassInput
              label="Nama PT Kedua (Haji / PIHK — Opsional)"
              value={identityDraft.secondaryCompanyName}
              onChange={(event) => setIdentityDraft((previous) => ({ ...previous, secondaryCompanyName: event.target.value }))}
              placeholder="Opsional"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <GlassInput
              label="Nomor Izin PPIU (Umroh)"
              value={identityDraft.ppiuNumber}
              onChange={(event) => setIdentityDraft((previous) => ({ ...previous, ppiuNumber: event.target.value }))}
              placeholder="Contoh: No. U.123 Tahun 2024"
            />
            <GlassInput
              label="Nomor Izin PIHK (Haji Khusus)"
              value={identityDraft.pihkNumber}
              onChange={(event) => setIdentityDraft((previous) => ({ ...previous, pihkNumber: event.target.value }))}
              placeholder="Contoh: No. 456 Tahun 2024"
            />
          </div>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-navy-deep"><MapPin className="h-4 w-4 text-champagne-dark" />Alamat Kantor Pusat</span>
            <textarea
              value={identityDraft.officeAddress}
              onChange={(event) => setIdentityDraft((previous) => ({ ...previous, officeAddress: event.target.value }))}
              rows={2}
              className="w-full resize-y rounded-2xl border border-navy-deep/15 bg-white/85 px-4 py-3 text-navy-deep focus:border-champagne focus:outline-none focus:ring-2 focus:ring-champagne/30"
              required
            />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-navy-deep"><Phone className="h-4 w-4 text-champagne-dark" />Nomor Darurat 24 Jam</span>
            <input
              type="tel"
              value={identityDraft.emergencyHotline}
              onChange={(event) => setIdentityDraft((previous) => ({ ...previous, emergencyHotline: event.target.value }))}
              className="w-full rounded-2xl border border-navy-deep/15 bg-white/85 px-4 py-3 text-navy-deep focus:border-champagne focus:outline-none focus:ring-2 focus:ring-champagne/30"
              required
            />
          </label>

          {identityError && <p role="alert" className="text-sm font-medium text-red-600">{identityError}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-navy-deep/10 pt-4 sm:flex-row sm:justify-between">
            <GlassButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setIdentityDraft(DEFAULT_TRAVEL_IDENTITY);
                setIdentityError('');
              }}
            >
              Pulihkan default
            </GlassButton>
            <div className="flex gap-2">
              <GlassButton type="button" variant="ghost" onClick={closeIdentitySettings}>Batal</GlassButton>
              <GlassButton type="button" variant="primary" onClick={handleIdentitySave} loading={identitySaving}>Simpan Identitas</GlassButton>
            </div>
          </div>
        </div>
      </GlassModal>

      <GlassModal
        isOpen={isImportModalOpen}
        onClose={closeImportModal}
        title="Konfirmasi Import Batch"
        description={`${importPreview?.valid.length || 0} data valid, ${importPreview?.invalid.length || 0} data error`}
        size="lg"
      >
        {importPreview && (
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {importPreview.valid.length > 0 && (
              <div>
                <h4 className="font-semibold text-navy-deep mb-2 flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Data Valid ({importPreview.valid.length})
                </h4>
                <div className="grid sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                  {importPreview.valid.map((emp: Employee, i: number) => (
                    <div key={i} className="p-2 rounded-xl bg-green-50/50 border border-green-200/50 text-sm">
                      <p className="font-medium text-navy-deep">{getEmployeeFullName(emp)}</p>
                      <p className="text-xs text-navy-slate/60">{emp.role_title} · {emp.employee_id}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {importPreview.invalid.length > 0 && (
              <div>
                <h4 className="font-semibold text-navy-deep mb-2 flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  Data Error ({importPreview.invalid.length})
                </h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {importPreview.invalid.map((item: any, i: number) => (
                    <div key={i} className="p-2 rounded-xl bg-red-50/50 border border-red-200/50 text-sm">
                      <p className="font-medium text-red-700">Baris {item.row}</p>
                      <ul className="list-disc list-inside text-xs text-red-600 mt-1 space-y-0.5">
                        {item.errors.map((err: string, ei: number) => <li key={ei}>{err}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-3 pt-4 border-t border-white/20">
              <GlassButton variant="ghost" className="flex-1" onClick={closeImportModal}>Batal</GlassButton>
              <GlassButton variant="primary" className="flex-1" onClick={handleImportConfirm} loading={isSaving} disabled={!importPreview.valid.length}>Import Data Valid</GlassButton>
            </div>
          </div>
        )}
      </GlassModal>
    </div>
  );
}

// Need to import IDCardBack for hidden cards
import { IDCardBack } from '@/components/cards/IDCardBack';
import { IDCardFront } from '@/components/cards/IDCardFront';
