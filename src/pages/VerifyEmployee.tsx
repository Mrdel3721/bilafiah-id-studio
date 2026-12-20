import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, MessageCircle, MapPin, ShieldCheck, UserRound, Building2 } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassComponents';
import { getSupabaseClient } from '@/lib/supabase';
import { signAssetPaths } from '@/lib/supabaseStorage';
import { TRAVEL_LOGO_URL } from '@/lib/travelIdentity';

interface VerifyEmployeeProps {
  employeeId: string;
}

interface VerifiedEmployeeData {
  employee_id: string;
  first_name: string;
  last_name: string;
  role_title: string;
  division: string;
  phone?: string;
  emergency_contact?: string;
  email?: string;
  photo_url: string | null;
  is_active?: boolean;
}

interface CompanyInfo {
  company_name: string;
  secondary_company_name?: string;
  ppiu_number?: string;
  pihk_number?: string;
  office_address: string;
  emergency_hotline?: string;
  official_license?: string;
}

interface VerifyRpcResponse {
  found: boolean;
  employee?: VerifiedEmployeeData | null;
  company?: CompanyInfo | null;
}

function formatWhatsAppUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

export function VerifyEmployee({ employeeId }: VerifyEmployeeProps) {
  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<VerifiedEmployeeData | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [company, setCompany] = useState<CompanyInfo>({
    company_name: 'PT Junnah bil afiah',
    office_address: '',
    emergency_hotline: '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const supabase = getSupabaseClient();
        const { data: rpcData, error: rpcError } = await (supabase as unknown as {
          rpc: (fn: string, args: { p_employee_id: string }) => Promise<{ data: unknown; error: Error | null }>;
        }).rpc('verify_employee_public', {
          p_employee_id: employeeId,
        });

        if (rpcError) throw rpcError;
        if (!active) return;

        const result = rpcData as VerifyRpcResponse | null;
        if (result?.company) {
          setCompany(result.company);
        }

        const emp = result?.found && result.employee ? result.employee : null;
        setEmployee(emp);

        if (emp?.photo_url && emp.is_active !== false) {
          try {
            const signed = await signAssetPaths([emp.photo_url]);
            if (active) setPhotoUrl(signed.get(emp.photo_url) ?? '');
          } catch (photoErr) {
            console.error('Gagal membuat signed URL foto karyawan:', photoErr);
          }
        }
      } catch (err) {
        console.error('Gagal memverifikasi data karyawan dari Supabase:', err);
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memverifikasi data karyawan.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [employeeId]);

  const isVerified = Boolean(employee && employee.is_active !== false);
  const contactPhone = employee?.phone || employee?.emergency_contact || '';
  const waUrl = contactPhone ? formatWhatsAppUrl(contactPhone) : '';

  return (
    <main className="app-ambient flex min-h-screen flex-col items-center justify-center px-4 py-8 safe-top-pad safe-bottom-pad">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <img src={TRAVEL_LOGO_URL} alt="Bilafiah Travel" className="h-12 w-auto object-contain" />
        </div>

        {loading ? (
          <GlassCard strong className="p-8 text-center">
            <p className="text-sm font-medium text-navy-slate">Memverifikasi ID Karyawan {employeeId}…</p>
          </GlassCard>
        ) : error ? (
          <GlassCard strong className="border-red-200 bg-red-50/90 p-6 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-red-600" />
            <h1 className="mt-3 text-lg font-bold text-red-900">Verifikasi Gagal</h1>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </GlassCard>
        ) : !isVerified || !employee ? (
          <GlassCard strong className="border-red-200 bg-red-50/90 p-7 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-red-900">
              {!employee ? 'ID Karyawan Tidak Terdaftar di Sistem' : 'Status Karyawan Sudah Tidak Aktif'}
            </h1>
            <p className="mt-2 text-sm text-red-700">
              {!employee
                ? `Nomor ID ${employeeId} tidak ditemukan dalam sistem resmi ${company.company_name}.`
                : `Nomor ID ${employeeId} (${employee.first_name} ${employee.last_name}) saat ini berstatus tidak aktif.`}
            </p>
          </GlassCard>
        ) : (
          <GlassCard strong className="overflow-hidden p-6 sm:p-7">
            <div className="flex items-center justify-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center text-xs font-bold tracking-wide text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                STAF RESMI TERVERIFIKASI — {company.company_name.toUpperCase()}
                {company.secondary_company_name ? ` & ${company.secondary_company_name.toUpperCase()}` : ''}
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center text-center">
              <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-[24px] border border-white/90 bg-slate-900/[0.04] shadow-md">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={`${employee.first_name} ${employee.last_name}`}
                    className="h-full w-full object-contain object-bottom"
                  />
                ) : (
                  <UserRound className="h-14 w-14 text-navy-deep/30" />
                )}
              </div>

              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-navy-deep">
                {employee.first_name} {employee.last_name}
              </h1>
              <p className="mt-1 text-sm font-semibold text-[#12B5B0]">
                {employee.role_title}{employee.division ? ` · ${employee.division}` : ''}
              </p>
              <span className="mt-2 inline-flex items-center rounded-full bg-navy-deep/5 px-3 py-1 text-xs font-bold tracking-wider text-navy-deep">
                ID: {employee.employee_id}
              </span>
            </div>

            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B192C] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B192C]/90"
              >
                <MessageCircle className="h-4 w-4" />
                Hubungi via WhatsApp
              </a>
            )}

            <div className="mt-6 space-y-3 border-t border-navy-deep/10 pt-5 text-xs text-navy-slate">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy-deep/70" />
                <div>
                  <p className="font-semibold text-navy-deep">Izin Resmi</p>
                  {company.ppiu_number || company.pihk_number ? (
                    <div className="space-y-0.5">
                      {company.ppiu_number && <p>Izin PPIU: {company.ppiu_number}</p>}
                      {company.pihk_number && <p>Izin PIHK: {company.pihk_number}</p>}
                    </div>
                  ) : (
                    <p>{company.official_license || 'PPIU & PIHK Resmi Kemenag RI'}</p>
                  )}
                </div>
              </div>
              {company.office_address && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-navy-deep/70" />
                  <div>
                    <p className="font-semibold text-navy-deep">Kantor Pusat</p>
                    <p>{company.office_address}</p>
                  </div>
                </div>
              )}
              {!company.office_address && !company.official_license && (
                <div className="flex items-center justify-center gap-2 text-navy-slate/80">
                  <Building2 className="h-4 w-4" />
                  <span>{company.company_name}</span>
                </div>
              )}
            </div>
          </GlassCard>
        )}
      </div>
    </main>
  );
}
