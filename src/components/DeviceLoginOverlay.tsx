import { useState, type CSSProperties } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useT } from '../i18n';
import { useAppStore } from '../stores/AppStore';
import { IS_MOBILE } from '../utils/platform';
import { Tooltip } from './ui/Tooltip';

/**
 * Twitch sign-in by code: approve on any device where you are signed in to
 * Twitch. Mobile falls back to it when the in-app WebView is unavailable;
 * desktop reaches it from "Sign in on another device" when Twitch refuses the
 * sign-in page on this machine.
 */
export default function DeviceLoginOverlay() {
  const t = useT();
  const info = useAppStore((s) => s.deviceCodeInfo);
  const [copied, setCopied] = useState(false);
  if (!info) return null;

  const openBrowser = async () => {
    try {
      await invoke('open_browser_url', { url: info.verificationUri });
    } catch {
      /* No external browser (e.g. bare emulator) — the code works from any browser. */
    }
  };
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(info.userCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be unavailable; the code is shown on screen regardless */
    }
  };
  const cancel = () => useAppStore.setState({ deviceCodeInfo: null, isLoading: false });

  const panel: CSSProperties = {
    width: '88%',
    maxWidth: 420,
    padding: '30px 24px',
    borderRadius: 20,
    background: 'rgba(24,24,27,0.94)',
    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.07)',
    textAlign: 'center',
  };
  const codeBox: CSSProperties = {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 34,
    letterSpacing: 6,
    fontWeight: 700,
    color: '#fff',
    padding: '14px 0',
    margin: '6px 0 4px',
    borderRadius: 12,
    background: 'rgba(255,255,255,0.04)',
    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)',
    cursor: 'pointer',
  };
  const primaryBtn: CSSProperties = {
    width: '100%',
    padding: '13px 0',
    marginTop: 18,
    borderRadius: 12,
    border: 'none',
    background: '#9147ff',
    color: '#fff',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.72)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }}
    >
      <div style={panel}>
        <div style={{ fontSize: 19, fontWeight: 700, color: '#fff', marginBottom: 6 }}>
          {t('device-login-overlay-title')}
        </div>
        <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.55)', lineHeight: 1.5, marginBottom: 16 }}>
          {IS_MOBILE
            ? t('device-login-overlay-hint-mobile')
            : t('device-login-overlay-hint-desktop')}
        </div>

        <Tooltip content={IS_MOBILE ? t('device-login-overlay-tap-to-copy') : t('device-login-overlay-click-to-copy')} describe>
          <div style={codeBox} onClick={copyCode}>
            {info.userCode}
          </div>
        </Tooltip>
        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', minHeight: 16 }}>
          {copied ? t('common-copied') : IS_MOBILE ? t('device-login-overlay-tap-code') : t('device-login-overlay-click-code')}
        </div>

        <button style={primaryBtn} onClick={openBrowser}>
          {IS_MOBILE
            ? t('device-login-overlay-open-link', { link: info.verificationUri.replace(/^https?:\/\//, '') })
            : t('device-login-overlay-open-browser')}
        </button>

        <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.45)', marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <span
            className="sn-loader"
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              background: '#9147ff',
              display: 'inline-block',
              animation: 'sn-pulse 1.4s ease-in-out infinite',
            }}
          />
          {t('device-login-overlay-waiting')}
        </div>

        <button
          onClick={cancel}
          style={{ marginTop: 16, background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', fontSize: 13, cursor: 'pointer' }}
        >
          {t('common-cancel')}
        </button>
      </div>
      <style>{`@keyframes sn-pulse{0%,100%{opacity:.35}50%{opacity:1}}`}</style>
    </div>
  );
}
