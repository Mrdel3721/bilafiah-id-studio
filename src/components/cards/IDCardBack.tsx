import { Employee, CARD_DIMENSIONS, getEmployeeFullName } from '@/types';
import { DEFAULT_TRAVEL_IDENTITY, TRAVEL_LOGO_URL, type TravelIdentity } from '@/lib/travelIdentity';
import { cn } from '@/utils/cn';

interface IDCardBackProps {
  employee: Employee;
  className?: string;
  isPreview?: boolean;
  travelIdentity?: TravelIdentity;
}

export function IDCardBack({
  employee,
  className,
  isPreview = false,
  travelIdentity = DEFAULT_TRAVEL_IDENTITY,
}: IDCardBackProps) {
  const { widthPx, heightPx } = CARD_DIMENSIONS;
  const logoSrc = travelIdentity.logoDataUrl || TRAVEL_LOGO_URL;

  const displayAddress =
    travelIdentity.officeAddress || 'Menteng, Jakarta Pusat, DKI Jakarta';

  return (
    <div
      className={cn(
        'relative isolate flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0A1A33] via-[#07152B] to-[#040D1B] text-white',
        className
      )}
      style={{
        width: isPreview ? '100%' : widthPx,
        height: isPreview ? 'auto' : heightPx,
        aspectRatio: `${widthPx} / ${heightPx}`,
        padding: isPreview ? '24px 20px' : '48px 40px',
      }}
      aria-label={`ID Card belakang - ${getEmployeeFullName(employee)}`}
    >
      {/* Ambient Glow halus ala Apple */}
      <div
        className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 h-48 w-64 rounded-full bg-[#D4AF37]/15 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-16 -right-12 h-44 w-44 rounded-full bg-[#3B82F6]/15 blur-3xl"
        aria-hidden="true"
      />

      {/* Bagian Atas: Label Resmi Minimalis */}
      <div className="relative z-10 flex flex-col items-center gap-2 pt-1">
        <div className="h-[3px] w-10 rounded-full bg-white/30" />
        <span
          className="font-semibold uppercase tracking-[0.22em] text-[#E5D3AE]"
          style={{ fontSize: isPreview ? '10px' : '15px' }}
        >
          Official Identity Card
        </span>
      </div>

      {/* Bagian Tengah: Logo & Nama Perusahaan */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center text-center">
        <div
          className="flex items-center justify-center rounded-2xl bg-white shadow-lg"
          style={{
            padding: isPreview ? '14px 20px' : '24px 36px',
            maxWidth: '82%',
          }}
        >
          <img
            src={logoSrc}
            alt="Logo Bilafiah Travel"
            className="w-auto object-contain"
            style={{
              height: isPreview ? '48px' : '84px',
              maxWidth: '100%',
            }}
          />
        </div>

        <div className="mt-5 flex flex-col items-center gap-1">
          <h2
            className="font-bold tracking-wide text-white"
            style={{
              fontSize: isPreview ? '16px' : '26px',
              lineHeight: 1.25,
            }}
          >
            {travelIdentity.companyName || 'PT Junnah bil afiah'}
          </h2>
          {travelIdentity.secondaryCompanyName && (
            <p
              className="font-medium tracking-wider text-white/70"
              style={{
                fontSize: isPreview ? '11px' : '18px',
                lineHeight: 1.3,
              }}
            >
              {travelIdentity.secondaryCompanyName}
            </p>
          )}
        </div>
      </div>

      {/* Bagian Bawah: Kartu Kaca (Frosted Glass) Informasi Pengembalian */}
      <div
        className="relative z-10 flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md"
        style={{
          padding: isPreview ? '14px 12px' : '26px 24px',
        }}
      >
        <div
          className="text-center font-semibold text-white"
          style={{
            fontSize: isPreview ? '12px' : '20px',
            lineHeight: 1.6,
          }}
          dir="rtl"
          lang="ar"
        >
          <p>في حال العثور على هذه البطاقة يرجى تسليمها</p>
          <p>إلى شركة بالعافية للحج والعمرة</p>
        </div>

        <div className="h-[1px] w-full bg-white/15" />

        <div className="flex flex-col items-center text-center gap-1">
          <p
            className="font-medium text-white/85"
            style={{
              fontSize: isPreview ? '11px' : '17px',
              lineHeight: 1.4,
            }}
          >
            {displayAddress}
          </p>
          {travelIdentity.emergencyHotline && (
            <p
              className="font-semibold tracking-wider text-[#E5D3AE]"
              style={{
                fontSize: isPreview ? '12px' : '19px',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {travelIdentity.emergencyHotline}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}