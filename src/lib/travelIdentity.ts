export interface TravelIdentity {
  logoDataUrl: string;
  logoPath: string;
  companyName: string;
  secondaryCompanyName: string;
  ppiuNumber: string;
  pihkNumber: string;
  officeAddress: string;
  emergencyHotline: string;
}

export const TRAVEL_LOGO_URL = '/logo-bilafiah.png';

export const DEFAULT_TRAVEL_IDENTITY: TravelIdentity = {
  logoDataUrl: '',
  logoPath: '',
  companyName: 'PT Junnah bil afiah',
  secondaryCompanyName: '',
  ppiuNumber: '',
  pihkNumber: '',
  officeAddress: 'Jl. Maleo Raya JE 8, No. 9, Bintaro Sektor 9, Tangerang Selatan, Banten, Indonesia 15229',
  emergencyHotline: '+62 21 7234 5678 (24 Jam)',
};

const STORAGE_KEY = 'bilafiah-travel-identity-v1';

export function loadTravelIdentity(): TravelIdentity {
  if (typeof window === 'undefined') return DEFAULT_TRAVEL_IDENTITY;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TRAVEL_IDENTITY;
    const saved: Partial<TravelIdentity> = JSON.parse(raw);
    return {
      logoDataUrl: typeof saved.logoDataUrl === 'string' ? saved.logoDataUrl : '',
      logoPath: typeof saved.logoPath === 'string' ? saved.logoPath : '',
      companyName: typeof saved.companyName === 'string' ? saved.companyName : DEFAULT_TRAVEL_IDENTITY.companyName,
      secondaryCompanyName: typeof saved.secondaryCompanyName === 'string' ? saved.secondaryCompanyName : '',
      ppiuNumber: typeof saved.ppiuNumber === 'string' ? saved.ppiuNumber : '',
      pihkNumber: typeof saved.pihkNumber === 'string' ? saved.pihkNumber : '',
      officeAddress: typeof saved.officeAddress === 'string' ? saved.officeAddress : DEFAULT_TRAVEL_IDENTITY.officeAddress,
      emergencyHotline: typeof saved.emergencyHotline === 'string' ? saved.emergencyHotline : DEFAULT_TRAVEL_IDENTITY.emergencyHotline,
    };
  } catch (error) {
    console.error('Gagal memuat pengaturan identitas Bilafiah Travel.', error);
    return DEFAULT_TRAVEL_IDENTITY;
  }
}

export function saveTravelIdentity(identity: TravelIdentity): void {
  if (typeof window === 'undefined') {
    throw new Error('Pengaturan identitas hanya dapat disimpan di browser.');
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
}
