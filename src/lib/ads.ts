import { ADS_CLIENT } from './money';
import { cachedPlus } from './plus';

/**
 * Loads Google AdSense once, never for Ditoo+ players.
 * Google's own consent message (set up in AdSense → Privacy & messaging) asks EU players first.
 */
export function loadAds() {
	if (typeof document === 'undefined' || !ADS_CLIENT || cachedPlus()) return;
	if (document.querySelector('script[data-ditoo-ads]')) return;
	const s = document.createElement('script');
	s.async = true;
	s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS_CLIENT}`;
	s.crossOrigin = 'anonymous';
	s.dataset.ditooAds = '1';
	document.head.appendChild(s);
}
