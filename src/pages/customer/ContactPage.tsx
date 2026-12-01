import React, { useState } from 'react';
import { CalendarDays, Clock, Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { IMAGES, formatWhatsAppUrl } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';

export const ContactPage: React.FC = () => {
  const { t, platformSettings, kisiniaRestaurant, navigate } = useStore();
  const [guestName, setGuestName] = useState('');
  const [guestMessage, setGuestMessage] = useState('');

  const displayWhatsapp = platformSettings.whatsappNumber || '0685919313';
  const bodyText = guestName.trim()
    ? `Hello Kisinia Restaurant, this is ${guestName.trim()}: ${guestMessage.trim()}`
    : guestMessage.trim() || 'Hello Kisinia Restaurant, I would like to inquire about dining or ordering.';
  const whatsappHref = formatWhatsAppUrl(displayWhatsapp, bodyText);
  const mailtoHref = `mailto:${kisiniaRestaurant.email}?subject=${encodeURIComponent(
    `Kisinia Restaurant Inquiry${guestName.trim() ? ` — ${guestName.trim()}` : ''}`
  )}&body=${encodeURIComponent(bodyText)}`;

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-8 sm:py-10 flex flex-col gap-8 sm:gap-10">
      <div className="border-b border-light-outline-variant pb-6 flex flex-col gap-2">
        <span className="font-label text-label-md text-[#38251F]">Kisinia Restaurant</span>
        <h1 className="font-headline text-display-md text-[#171414]">{t.contact.title}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
          {t.contact.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Restaurant Details & Social Links */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#38251F] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-label text-label-md text-[#5E4E4A]">{t.contact.addressLabel}</h2>
                <p className="font-body text-body-lg text-[#171414]">{kisiniaRestaurant.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#38251F] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-label text-label-md text-[#5E4E4A]">{t.contact.hoursLabel}</h2>
                <p className="font-body text-body-lg text-[#171414]">
                  {kisiniaRestaurant.openingHours}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#38251F] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-label text-label-md text-[#5E4E4A]">{t.contact.phoneLabel}</h2>
                <a
                  href={`tel:${kisiniaRestaurant.phone}`}
                  className="font-body text-body-lg text-[#38251F] font-medium hover:underline tabular-nums"
                >
                  {kisiniaRestaurant.phone}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-[#38251F] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-label text-label-md text-[#5E4E4A]">WhatsApp</h2>
                <a
                  href={formatWhatsAppUrl(displayWhatsapp)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-body text-body-lg text-[#38251F] font-medium hover:underline tabular-nums"
                >
                  {displayWhatsapp}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 min-w-0">
              <Mail className="w-5 h-5 text-[#38251F] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h2 className="font-label text-label-md text-[#5E4E4A]">{t.contact.emailLabel}</h2>
                <a
                  href={`mailto:${kisiniaRestaurant.email}`}
                  className="font-body text-body-lg text-[#38251F] font-medium hover:underline break-all"
                >
                  {kisiniaRestaurant.email}
                </a>
              </div>
            </div>

            <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-3">
              <h2 className="font-label text-label-md text-[#5E4E4A]">{t.contact.socialLabel}</h2>
              <div className="flex flex-wrap gap-2.5">
                {platformSettings.instagramUrl && (
                  <a
                    href={platformSettings.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
                  >
                    <Instagram className="w-4 h-4" />
                    <span>Instagram</span>
                  </a>
                )}
                {platformSettings.facebookUrl && (
                  <a
                    href={platformSettings.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center px-4 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-[#171414] hover:bg-light-surface-container"
                  >
                    Facebook
                  </a>
                )}
                {platformSettings.tiktokUrl && (
                  <a
                    href={platformSettings.tiktokUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center px-4 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-[#171414] hover:bg-light-surface-container"
                  >
                    TikTok
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-light-outline-variant aspect-[16/9] bg-light-surface-container">
            <SafeImage
              src={platformSettings.contactImage || IMAGES.terraceEvening}
              alt="Kisinia Restaurant Masaki outdoor courtyard"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Direct Inquiry Composer */}
        <div className="lg:col-span-6 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 sm:p-8 flex flex-col gap-5">
          <div className="rounded-xl bg-[#38251F] text-[#FFF8F5] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="font-title text-title-md block">Book a Table & Pre-Order Meals</span>
              <span className="font-body text-body-sm text-[#EAD9D6]">
                Reserve your arrival time and optionally select dishes in advance.
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate({ view: 'reserve' })}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E8B8BC] text-[#171414] font-label text-label-md hover:bg-white transition-colors shrink-0"
            >
              <CalendarDays className="w-4 h-4" />
              <span>{t.nav.reserve}</span>
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-[#171414]">
              {t.contact.inquiryTitle}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {t.contact.inquirySubtitle}
            </p>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-[#171414]">{t.auth.fullName}</span>
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="e.g. Asha Khamis"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-[#171414]">Message / Table Request</span>
            <textarea
              rows={4}
              value={guestMessage}
              onChange={(e) => setGuestMessage(e.target.value)}
              placeholder="Tell us your preferred date, party size, or dish question..."
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
            />
          </label>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto sm:flex-1 sm:min-w-[180px] px-5 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t.contact.sendWhatsApp}</span>
            </a>

            <a
              href={mailtoHref}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto sm:flex-1 sm:min-w-[160px] px-5 py-3 rounded-lg border border-light-outline-variant bg-light-surface-container-low text-[#171414] font-label text-label-lg hover:bg-light-surface-container transition-colors"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>{t.contact.sendEmail}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
