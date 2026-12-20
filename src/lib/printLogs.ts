import { getSupabaseClient } from '@/lib/supabase';

export type PrintFormat = 'png' | 'pdf' | 'a4_pdf';

interface PrintLogInput {
  format: PrintFormat;
  employeeIds?: string[];
  fileName?: string;
  metadata?: Record<string, unknown>;
}

export async function recordPrintLog(input: PrintLogInput): Promise<void> {
  const client = getSupabaseClient();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error('Sesi login tidak valid; riwayat ekspor tidak dapat dicatat.');

  const { error } = await client.from('print_logs').insert({
    user_id: userData.user.id,
    employee_ids: input.employeeIds ?? [],
    format: input.format,
    file_name: input.fileName ?? null,
    metadata: input.metadata ?? {},
  });
  if (error) throw error;
}
