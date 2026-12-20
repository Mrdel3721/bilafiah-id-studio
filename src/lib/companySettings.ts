import { getSupabaseClient } from '@/lib/supabase';
import { signAssetPaths, uploadAsset, removeAssetPaths } from '@/lib/supabaseStorage';
import {
  DEFAULT_TRAVEL_IDENTITY,
  type TravelIdentity,
} from '@/lib/travelIdentity';

export async function fetchCompanySettings(): Promise<TravelIdentity> {
  const { data, error } = await getSupabaseClient()
    .from('company_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Pengaturan perusahaan belum tersedia. Pastikan migrasi Supabase sudah diterapkan.');

  const row = data as Record<string, unknown>;
  const logoUrl = typeof row.logo_url === 'string' ? row.logo_url : '';
  const paths = logoUrl ? await signAssetPaths([logoUrl]) : new Map<string, string>();
  return {
    logoDataUrl: logoUrl ? paths.get(logoUrl) ?? '' : '',
    logoPath: logoUrl,
    companyName: typeof row.company_name === 'string' ? row.company_name : DEFAULT_TRAVEL_IDENTITY.companyName,
    secondaryCompanyName: typeof row.secondary_company_name === 'string' ? row.secondary_company_name : '',
    ppiuNumber: typeof row.ppiu_number === 'string' ? row.ppiu_number : '',
    pihkNumber: typeof row.pihk_number === 'string' ? row.pihk_number : '',
    officeAddress: typeof row.office_address === 'string' ? row.office_address : '',
    emergencyHotline: typeof row.emergency_hotline === 'string' ? row.emergency_hotline : '',
  };
}

export async function saveCompanySettings(identity: TravelIdentity): Promise<TravelIdentity> {
  const client = getSupabaseClient();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error('Sesi login tidak valid. Silakan masuk kembali.');

  let logoPath = identity.logoPath || '';
  if (!logoPath && identity.logoDataUrl.startsWith('data:image/')) {
    const response = await fetch(identity.logoDataUrl);
    if (!response.ok) throw new Error('Logo lama tidak dapat dibaca untuk diunggah.');
    const blob = await response.blob();
    const file = new File([blob], 'company-logo.png', { type: blob.type || 'image/png' });
    const uploaded = await uploadAsset(file, 'branding', userData.user.id);
    logoPath = uploaded.path;
  }

  const { error } = await client.from('company_settings').upsert({
    id: 1,
    company_name: identity.companyName.trim() || DEFAULT_TRAVEL_IDENTITY.companyName,
    secondary_company_name: identity.secondaryCompanyName.trim(),
    ppiu_number: identity.ppiuNumber.trim(),
    pihk_number: identity.pihkNumber.trim(),
    logo_url: logoPath || null,
    office_address: identity.officeAddress.trim(),
    emergency_hotline: identity.emergencyHotline.trim(),
    updated_by: userData.user.id,
  } as never);
  if (error) throw error;

  const signedUrls = logoPath ? await signAssetPaths([logoPath]) : new Map<string, string>();
  return {
    ...identity,
    logoPath,
    logoDataUrl: logoPath ? signedUrls.get(logoPath) ?? '' : '',
  };
}

export async function cleanupReplacedCompanyLogo(previousPath: string, currentPath: string): Promise<void> {
  if (previousPath && previousPath !== currentPath) await removeAssetPaths([previousPath]);
}
