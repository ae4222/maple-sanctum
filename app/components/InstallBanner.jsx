"use client";
import { useEffect, useState } from "react";

const font = "'EB Garamond', Garamond, Georgia, serif";
const KEY = "pwa_banner_dismissed";

export default function InstallBanner() {
  const [show, setShow] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [deferred, setDeferred] = useState(null);

  useEffect(() => {
    try { if (localStorage.getItem(KEY)) return; } catch {}

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone;
    if (standalone) return; // ติดตั้งแล้ว ไม่ต้องโชว์

    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua);
    const android = /android/i.test(ua);
    if (!ios && !android) return; // โชว์เฉพาะมือถือ

    if (ios) {
      setIsIOS(true);
      setShow(true);
      return;
    }

    const handler = (e) => {
      e.preventDefault();
      setDeferred(e);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  function dismiss() {
    try { localStorage.setItem(KEY, "1"); } catch {}
    setShow(false);
  }

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    dismiss();
  }

  if (!show) return null;

  return (
    <div style={{
      background: "#ffffff08", border: "1px solid #c9a84c44",
      borderRadius: 14, padding: "14px 18px", marginBottom: 24,
      fontFamily: font, color: "#e8d5c4", fontSize: 15, lineHeight: 1.7,
      display: "flex", gap: 12, alignItems: "flex-start",
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ color: "#c9a84c", letterSpacing: 2, fontSize: 12, marginBottom: 6 }}>
          ✦ KEEP MAPLE ON YOUR HOME SCREEN
        </div>
        {isIOS ? (
          <div>แตะปุ่ม <b>Share</b> (ไอคอนสี่เหลี่ยมมีลูกศรขึ้น) ใน Safari แล้วเลือก <b>Add to Home Screen</b></div>
        ) : (
          <div>
            เปิด Maple ได้เร็วขึ้นเหมือนแอป{" "}
            <button onClick={install} style={{
              background: "#c9a84c", color: "#1a0800", border: "none",
              borderRadius: 8, padding: "4px 12px", cursor: "pointer",
              fontFamily: font, fontSize: 14, marginLeft: 6,
            }}>Install</button>
          </div>
        )}
      </div>
      <button onClick={dismiss} aria-label="close" style={{
        background: "none", border: "none", color: "#8b7355",
        cursor: "pointer", fontSize: 18, fontFamily: font,
      }}>×</button>
    </div>
  );
}