"use client";

import { useState, useSyncExternalStore } from "react";
import { Link as LinkIcon, Check, Share2 } from "lucide-react";
import { buildSocialShareLinks } from "@/lib/social-share";

// Fallback SVGs since lucide-react is missing brand icons in the current version
const FacebookIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>
  </svg>
);

const TwitterIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"></path>
  </svg>
);

const LinkedinIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path>
    <rect x="2" y="9" width="4" height="12"></rect>
    <circle cx="4" cy="4" r="2"></circle>
  </svg>
);

const WhatsappIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
  </svg>
);

const emptySubscribe = () => () => {};

export default function SocialShare({ title, canonicalUrl = "" }) {
  const currentUrl = useSyncExternalStore(
    emptySubscribe,
    () => window.location.href,
    () => canonicalUrl || ""
  );
  const canNativeShare = useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false
  );
  const [copied, setCopied] = useState(false);

  const links = buildSocialShareLinks({
    url: currentUrl,
    canonicalUrl,
    title,
  });

  if (!links.shareUrl) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(links.shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, url: links.shareUrl });
    } catch {
      // User dismissed native share sheet
    }
  };

  const buttonStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    border: '1px solid #cbd5e1',
    background: 'transparent',
    color: '#64748b',
    cursor: 'pointer',
    transition: 'all 0.2s',
  };

  const activeStyle = {
    ...buttonStyle,
    background: '#f1f5f9',
    color: '#0f172a',
    borderColor: '#94a3b8'
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', marginTop: '24px', marginBottom: '12px' }}>
      <span style={{ fontSize: '0.9rem', fontWeight: '600', color: '#64748b' }}>Share:</span>
      
      <a 
        href={links.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        style={buttonStyle}
        onMouseOver={(e) => { e.currentTarget.style.color = '#16a34a'; e.currentTarget.style.borderColor = '#16a34a'; e.currentTarget.style.background = '#dcfce7'; }}
        onMouseOut={(e) => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = 'transparent'; }}
        title="Share on WhatsApp"
        aria-label="Share on WhatsApp"
      >
        <WhatsappIcon />
      </a>

      <a 
        href={links.facebook} 
        target="_blank" 
        rel="noopener noreferrer" 
        style={buttonStyle}
        onMouseOver={(e) => { e.currentTarget.style.color = '#1877f2'; e.currentTarget.style.borderColor = '#1877f2'; e.currentTarget.style.background = '#e7f0fd'; }}
        onMouseOut={(e) => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = 'transparent'; }}
        title="Share on Facebook"
        aria-label="Share on Facebook"
      >
        <FacebookIcon />
      </a>

      <a 
        href={links.twitter} 
        target="_blank" 
        rel="noopener noreferrer" 
        style={buttonStyle}
        onMouseOver={(e) => { e.currentTarget.style.color = '#000000'; e.currentTarget.style.borderColor = '#000000'; e.currentTarget.style.background = '#f1f5f9'; }}
        onMouseOut={(e) => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = 'transparent'; }}
        title="Share on X (Twitter)"
        aria-label="Share on X (Twitter)"
      >
        <TwitterIcon />
      </a>

      <a 
        href={links.linkedin} 
        target="_blank" 
        rel="noopener noreferrer" 
        style={buttonStyle}
        onMouseOver={(e) => { e.currentTarget.style.color = '#0a66c2'; e.currentTarget.style.borderColor = '#0a66c2'; e.currentTarget.style.background = '#e6f0f9'; }}
        onMouseOut={(e) => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = 'transparent'; }}
        title="Share on LinkedIn"
        aria-label="Share on LinkedIn"
      >
        <LinkedinIcon />
      </a>

      {canNativeShare && (
        <button
          type="button"
          onClick={handleNativeShare}
          style={buttonStyle}
          onMouseOver={(e) => { e.currentTarget.style.color = '#0f172a'; e.currentTarget.style.borderColor = '#94a3b8'; e.currentTarget.style.background = '#f1f5f9'; }}
          onMouseOut={(e) => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = 'transparent'; }}
          title="Share via device"
          aria-label="Share via device"
        >
          <Share2 size={18} />
        </button>
      )}

      <button 
        type="button"
        onClick={handleCopyLink} 
        style={copied ? activeStyle : buttonStyle}
        onMouseOver={(e) => { if(!copied) { e.currentTarget.style.color = '#0f172a'; e.currentTarget.style.borderColor = '#94a3b8'; e.currentTarget.style.background = '#f1f5f9'; } }}
        onMouseOut={(e) => { if(!copied) { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = 'transparent'; } }}
        title={copied ? "Link copied" : "Copy Link"}
        aria-label={copied ? "Link copied" : "Copy Link"}
      >
        {copied ? <Check size={18} color="#10b981" /> : <LinkIcon size={18} />}
      </button>
      {copied && (
        <span style={{ fontSize: '0.82rem', fontWeight: '600', color: '#10b981' }}>
          Link copied
        </span>
      )}
    </div>
  );
}
