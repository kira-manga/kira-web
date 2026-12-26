import type { Route } from 'next';
import Link from 'next/link';
import { useId } from 'react';

import { Brand } from '@/components/layout/brand';
import { MobileMenu } from '@/components/layout/mobile-menu';
import { ArrowIcon, CloseIcon, MenuIcon } from '@/components/ui/icons';
import { LocalizedText } from '@/components/ui/localized-text';
import { PreferenceControls } from '@/components/ui/preferences';
import { siteCopy } from '@/content/site';
import type { Language } from '@/content/types';
import { localizePath } from '@/lib/locale';

export function SiteHeader({ locale = 'en' }: { locale?: Language }) {
  const labelId = useId();
  const activateHref = localizePath('/activate', locale) as Route;

  return (
    <header className="siteHeader">
      <nav className="nav shell" aria-labelledby={`${labelId}-header-navigation`}>
        <span className="srOnly" id={`${labelId}-header-navigation`}>
          <LocalizedText en={siteCopy.header.navigationLabel.en} ar={siteCopy.header.navigationLabel.ar} />
        </span>
        <Brand locale={locale} />
        <div className="desktopNav" role="group" aria-labelledby={`${labelId}-primary-links`}>
          <span className="srOnly" id={`${labelId}-primary-links`}>
            <LocalizedText en={siteCopy.header.primaryLinksLabel.en} ar={siteCopy.header.primaryLinksLabel.ar} />
          </span>
          {siteCopy.navigation.map((item) => <Link key={item.href} href={localizePath(item.href, locale) as Route}><LocalizedText en={item.label.en} ar={item.label.ar} /></Link>)}
        </div>
        <div className="headerActions">
          <PreferenceControls compact />
          <Link className="headerCta" href={activateHref}>
            <LocalizedText en={siteCopy.header.cta.en} ar={siteCopy.header.cta.ar} /> <ArrowIcon />
          </Link>
        </div>
        <MobileMenu>
          <summary>
            <span className="srOnly"><LocalizedText en={siteCopy.header.menuLabel.en} ar={siteCopy.header.menuLabel.ar} /></span>
            <span className="menuOpen"><MenuIcon /></span>
            <span className="menuClose"><CloseIcon /></span>
          </summary>
          <div className="mobileMenuPanel">
            <PreferenceControls />
            {siteCopy.navigation.map((item) => <Link key={item.href} href={localizePath(item.href, locale) as Route}><LocalizedText en={item.label.en} ar={item.label.ar} /></Link>)}
            <Link className="button buttonPrimary" href={activateHref}><LocalizedText en={siteCopy.header.cta.en} ar={siteCopy.header.cta.ar} /> <ArrowIcon /></Link>
          </div>
        </MobileMenu>
      </nav>
    </header>
  );
}
