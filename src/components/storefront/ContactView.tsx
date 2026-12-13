import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { StoreSettings } from '../../types/store';

export interface ContactViewProps {
  settings: StoreSettings;
}

export function ContactView({ settings }: ContactViewProps) {
  const whatsappClean = (settings.whatsappNumber || '+201004829100').replace(
    /[^\d]/g,
    '',
  );

  return (
    <div className="mx-auto w-full max-w-[1160px] px-6 py-14 md:py-20">
      <div className="border-b border-[#24242A] pb-6">
        <p className="text-xs tracking-wide text-[#D4B475]">
          Cairo Flagship & Client Concierge
        </p>
        <h1 className="font-display mt-1 text-4xl font-normal text-[#F5F2EB] md:text-5xl">
          Contact Atelier
        </h1>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <p className="text-sm leading-relaxed text-[#A8A297]">
            Visit our Zamalek salon for private garment fittings, tailoring adjustments, or direct pickup of your online reservation.
          </p>

          <dl className="divide-y divide-[#24242A] border-y border-[#24242A] text-sm">
            <div className="flex items-start gap-4 py-4">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D4B475]" />
              <div>
                <dt className="text-xs text-[#A8A297]">Boutique Address</dt>
                <dd className="mt-0.5 font-medium text-[#F5F2EB]">
                  {settings.storeAddress || '18 Brazil Street, Zamalek, Cairo'}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-4 py-4">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#D4B475]" />
              <div>
                <dt className="text-xs text-[#A8A297]">Opening Hours</dt>
                <dd className="mt-0.5 font-medium text-[#F5F2EB]">
                  Saturday – Thursday · 11:00 AM – 10:00 PM
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-4 py-4">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#D4B475]" />
              <div>
                <dt className="text-xs text-[#A8A297]">Direct Telephone</dt>
                <dd className="mt-0.5 font-mono-tabular font-medium text-[#F5F2EB]">
                  {settings.whatsappNumber || '+20 100 482 9100'}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-4 py-4">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#D4B475]" />
              <div>
                <dt className="text-xs text-[#A8A297]">Concierge Email</dt>
                <dd className="mt-0.5 font-medium text-[#F5F2EB]">
                  concierge@storeflow-atelier.com
                </dd>
              </div>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={`https://wa.me/${whatsappClean}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 bg-[#F5F2EB] px-5 text-xs font-medium text-[#09090B] transition-colors hover:bg-[#D4B475]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp Concierge</span>
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center border border-[#34343D] bg-[#141418] px-5 text-xs font-medium text-[#F5F2EB] hover:border-[#D4B475]"
            >
              Instagram
            </a>
            <a
              href="https://pinterest.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center border border-[#2C2C34] bg-[#121215] px-5 text-xs font-medium text-[#A8A297] hover:border-[#D4B475] hover:text-[#F5F2EB]"
            >
              Lookbook Archive
            </a>
          </div>
        </div>

        <div className="overflow-hidden border border-[#2C2C34] bg-[#121215] shadow-[0_24px_60px_rgba(0,0,0,0.6)] lg:col-span-6">
          <img
            src="/src/assets/images/hero_wardrobe_backdrop_1797123105680.jpg"
            alt="Zamalek Flagship Salon"
            referrerPolicy="no-referrer"
            className="h-full min-h-[340px] w-full object-cover opacity-90"
          />
        </div>
      </div>
    </div>
  );
}
