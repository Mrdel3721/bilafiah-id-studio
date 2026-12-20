import { getSupabaseClient } from '@/lib/supabase';

export const ASSETS_BUCKET = 'bilafiah-assets';
export type AssetFolder = 'photos' | 'branding';

export interface UploadedAsset {
  path: string;
  signedUrl: string;
}

export async function uploadAsset(
  file: File,
  folder: AssetFolder,
  ownerId: string,
  fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`
): Promise<UploadedAsset> {
  const extension = file.name.split('.').pop()?.toLowerCase() || 'png';
  const path = `${folder}/${ownerId}/${fileName}.${extension}`;
  const client = getSupabaseClient();
  const { error: uploadError } = await client.storage.from(ASSETS_BUCKET).upload(path, file, {
    cacheControl: '3600',
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { data, error: signedUrlError } = await client.storage
    .from(ASSETS_BUCKET)
    .createSignedUrl(path, 60 * 60);
  if (signedUrlError) {
    const { error: cleanupError } = await client.storage.from(ASSETS_BUCKET).remove([path]);
    if (cleanupError) {
      throw new Error(`URL foto gagal dibuat dan file sementara gagal dihapus: ${cleanupError.message}`);
    }
    throw signedUrlError;
  }

  return { path, signedUrl: data.signedUrl };
}

export async function signAssetPaths(paths: string[]): Promise<Map<string, string>> {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  if (uniquePaths.length === 0) return new Map();

  const result = new Map<string, string>();
  const storage = getSupabaseClient().storage.from(ASSETS_BUCKET);
  for (let offset = 0; offset < uniquePaths.length; offset += 100) {
    const batch = uniquePaths.slice(offset, offset + 100);
    const { data, error } = await storage.createSignedUrls(batch, 60 * 60);
    if (error || !data) continue;

    for (const item of data) {
      if (item.path && item.signedUrl) result.set(item.path, item.signedUrl);
    }
  }
  return result;
}

export async function removeAssetPaths(paths: string[]): Promise<void> {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  if (uniquePaths.length === 0) return;
  const { error } = await getSupabaseClient().storage.from(ASSETS_BUCKET).remove(uniquePaths);
  if (error) throw error;
}

let brandingAssetsPromise: Promise<void> | undefined;

export function ensureBrandingAssets(): Promise<void> {
  if (brandingAssetsPromise) return brandingAssetsPromise;
  brandingAssetsPromise = uploadMissingBrandingAssets().catch((error: unknown) => {
    brandingAssetsPromise = undefined;
    throw error;
  });
  return brandingAssetsPromise;
}

async function uploadMissingBrandingAssets(): Promise<void> {
  const client = getSupabaseClient();
  const { data: existing, error: listError } = await client.storage
    .from(ASSETS_BUCKET)
    .list('branding', { limit: 1000 });
  if (listError) throw listError;

  const existingNames = new Set((existing ?? []).map((item) => item.name));
  const defaults = [
    { path: '/logo-bilafiah.png', name: 'official-logo.png', type: 'image/png' },
    { path: '/card-template-front.png', name: 'card-template-front.png', type: 'image/png' },
    { path: '/card-template-back.png', name: 'card-template-back.png', type: 'image/png' },
  ];

  for (const asset of defaults) {
    if (existingNames.has(asset.name)) continue;
    const response = await fetch(asset.path);
    if (!response.ok) throw new Error(`Aset branding ${asset.name} tidak dapat dibaca.`);
    const file = new File([await response.blob()], asset.name, { type: asset.type });
    const { error } = await client.storage.from(ASSETS_BUCKET).upload(`branding/${asset.name}`, file, {
      contentType: asset.type,
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw error;
  }
}
