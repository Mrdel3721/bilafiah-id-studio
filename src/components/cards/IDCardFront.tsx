import { QRCodeSVG } from 'qrcode.react';
import { UserRound } from 'lucide-react';
import { Employee, CARD_DIMENSIONS, getEmployeeFullName } from '@/types';
import { cn } from '@/utils/cn';

const FRONT_TEMPLATE_URL = '/card-template-front.png';

interface IDCardFrontProps {
  employee: Employee;
  className?: string;
  isPreview?: boolean;
  logoUrl?: string;
}

export function IDCardFront({
  employee,
  className,
  isPreview = false,
  logoUrl = '/logo-bilafiah.png',
}: IDCardFrontProps) {
  const { widthPx, heightPx } = CARD_DIMENSIONS;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const qrValue = employee.employee_id ? `${origin}/verify/${employee.employee_id}` : `${origin}/verify`;

  return (
    <div
      className={cn('relative isolate overflow-hidden bg-white', isPreview ? '' : 'shadow-none', className)}
      style={{
        width: isPreview ? '100%' : widthPx,
        height: isPreview ? '100%' : heightPx,
        aspectRatio: isPreview ? `${widthPx}/${heightPx}` : undefined,
        containerType: 'size',
      }}
      aria-label={`ID Card depan - ${getEmployeeFullName(employee)}`}
    >
      <img
        src={FRONT_TEMPLATE_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill"
      />

      <div aria-hidden="true" className="absolute bg-white" style={{ left: 0, top: 0, width: '51%', height: '17%' }} />
      <img
        src={logoUrl}
        alt="Logo Bilafiah Travel"
        className="absolute object-contain"
        style={{ left: '4.3%', top: '1.8%', width: '43%', height: '13.5%' }}
      />

      <div
        aria-hidden="true"
        className="absolute bg-white"
        style={{ left: '21%', top: '12.8%', width: '70%', height: '54.2%' }}
      />
      <div
        aria-hidden="true"
        className="absolute bg-[#12B5B0]"
        style={{
          left: '23.5%',
          top: '31%',
          width: '57%',
          height: '33%',
          borderRadius: '48% 42% 16% 17% / 42% 45% 17% 18%',
        }}
      />

      {(employee.photo_preview_url || employee.photo_url) ? (
        <div
          className="absolute z-10 overflow-hidden"
          style={{
            left: '11%',
            top: '10%',
            width: '82%',
            height: '54%',
            borderRadius: '0 0 17% 18% / 0 0 17% 18%',
          }}
        >
          <img
            src={employee.photo_preview_url || employee.photo_url}
            alt={`Foto ${getEmployeeFullName(employee)}`}
            className="h-full w-full object-contain object-bottom"
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="absolute flex items-center justify-center rounded-full bg-[#0B192C]/10 text-white/90"
          style={{ left: '42%', top: '39%', width: '20%', aspectRatio: '1' }}
        >
          <UserRound className="h-[62%] w-[62%] stroke-[1.5]" />
        </div>
      )}

      <div
        aria-hidden="true"
        className="absolute bg-white"
        style={{ left: '21.5%', top: '67.8%', width: '64%', height: '18.7%' }}
      />
      <div
        className="absolute z-20 flex items-center justify-center truncate rounded-full bg-[#E5F52B] px-[1.4cqw] text-center font-extrabold text-[#0B192C]"
        style={{
          left: '6.7%',
          top: '39.1%',
          width: '31%',
          height: '6.2%',
          fontSize: '2.7cqw',
          lineHeight: 1.1,
        }}
      >
        {employee.role_title || 'الرئيس المدير'}
      </div>

      <div
        className="absolute truncate font-extrabold uppercase tracking-[0.08em] text-[#0B192C]"
        style={{ left: '25.2%', top: '68.5%', width: '61%', fontSize: '7cqw', lineHeight: 1.05 }}
        dir="auto"
      >
        {employee.first_name || 'NAMA DEPAN'}
      </div>
      <div
        className="absolute truncate font-extrabold uppercase tracking-[0.08em] text-[#12B5B0]"
        style={{ left: '25.2%', top: '73.1%', width: '61%', fontSize: '7cqw', lineHeight: 1.05 }}
        dir="auto"
      >
        {employee.last_name || 'NAMA BELAKANG'}
      </div>
      <div
        className="absolute truncate font-extrabold tracking-[0.08em] text-[#0B192C]"
        style={{ left: '25.2%', top: '81.7%', width: '65%', fontSize: '5.1cqw', lineHeight: 1.1 }}
      >
        {employee.employee_id}
      </div>

      <div
        aria-hidden="true"
        className="absolute bg-[#0B1C3B]"
        style={{ left: '31%', top: '91.2%', width: '48%', height: '6.2%' }}
      />
      <div
        className="absolute flex items-center justify-center rounded-md border border-[#12B5B0]/40 bg-white p-[0.55cqw]"
        style={{ left: '17.3%', top: '90.4%', width: '12.6%', aspectRatio: '1' }}
      >
        <QRCodeSVG value={qrValue} size={80} level="M" includeMargin bgColor="#FFFFFF" fgColor="#0B192C" className="h-full w-full" />
      </div>
      <div
        className="absolute truncate text-center text-[11px] font-bold tracking-tight text-white"
        style={{ left: '30.5%', top: '92.4%', width: '54%', lineHeight: 1.15 }}
        dir="ltr"
      >
        {employee.email}
      </div>
    </div>
  );
}
