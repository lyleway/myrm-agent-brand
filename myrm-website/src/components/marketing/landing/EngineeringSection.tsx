'use client';

import { useTranslations } from 'next-intl';

const CARD_KEYS = ['shellCompression', 'cacheObservability', 'toolOutputIntelligence', 'liveValidation'] as const;

export default function EngineeringSection() {
  const t = useTranslations('marketing');

  return (
    <section className="ed-section-main py-20 sm:py-40">
      <div className="mx-auto max-w-[1080px] px-6">
        <div className="ed-reveal mx-auto max-w-lg text-center">
          <h2 className="text-[clamp(1.8rem,4vw,2.6rem)] font-semibold tracking-[-0.02em]">{t('engineering.title')}</h2>
          <p className="mt-5 text-[15px] leading-relaxed font-light" style={{ color: 'var(--ed-dim)' }}>{t('engineering.subtitle')}</p>
        </div>
        <div className="ed-reveal mt-16">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CARD_KEYS.map((key) => (
              <div
                key={key}
                className="rounded-2xl p-4 sm:p-5"
                style={{ border: '1px solid var(--ed-border)', background: 'var(--ed-surface)' }}
              >
                <p className="text-[12px] font-semibold">{t(`engineering.cards.${key}.title`)}</p>
                <p className="mt-2 text-[11px] sm:text-[12px] leading-relaxed font-light" style={{ color: 'var(--ed-dim)' }}>
                  {t(`engineering.cards.${key}.desc`)}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-center text-[11px] ed-mono leading-relaxed" style={{ color: 'var(--ed-muted)' }}>
            {t('engineering.ptcFootnote')}
          </p>
        </div>
      </div>
    </section>
  );
}
