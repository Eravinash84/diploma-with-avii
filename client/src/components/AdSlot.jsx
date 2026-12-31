import React, { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

export default function AdSlot({ className = '' }) {
  const { meta } = useAuth();
  const pushedRef = useRef(false);
  const { ads_enabled, adsense_client_id, ad_slot_banner } = meta.settings || {};

  useEffect(() => {
    if (!ads_enabled || !adsense_client_id || !ad_slot_banner || pushedRef.current) return;

    const scriptId = 'google-adsense-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        adsense_client_id
      )}`;
      document.head.appendChild(script);
    }

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // AdSense script still loading or blocked by adblocker
    }
  }, [ads_enabled, adsense_client_id, ad_slot_banner]);

  if (!ads_enabled || !adsense_client_id || !ad_slot_banner) {
    return null;
  }

  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-2 text-center ${className}`}>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        Advertisement
      </p>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={adsense_client_id}
        data-ad-slot={ad_slot_banner}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
