import { asset } from '../lib/base.js';

// Unizova wordmark. When an admin white-labels the app (Admin -> Platform), the mark + their own name is shown instead.
export default function BrandLogo({ branding, className = '' }) {
  return (
    <div className={`brand ${className}`}>
      {branding.appName === 'Unizova' ? (
        <div className="brand-full">
          <img className="brand-word" src={asset('unizova-logo-dark.png')} alt="Unizova Technologies" />
          {branding.tagline && <div className="brand-sub">{branding.tagline}</div>}
        </div>
      ) : (
        <>
          <img className="brand-img" src={asset('logo.png')} alt="" />
          <div><div className="brand-name">{branding.appName}</div><div className="brand-sub">{branding.tagline}</div></div>
        </>
      )}
    </div>
  );
}
