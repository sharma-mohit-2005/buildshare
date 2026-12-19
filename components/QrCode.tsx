"use client";

/* eslint-disable @next/next/no-img-element */
import QRCode from "qrcode";
import { useEffect, useState } from "react";

export function QrCode({ value, size = 168 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: "#0a0c11", light: "#ffffff" } })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [value, size]);

  return (
    <div
      className="grid place-items-center rounded-2xl bg-white p-2.5"
      style={{ width: size + 20, height: size + 20 }}
    >
      {src ? (
        <img src={src} alt="QR code for the install link" width={size} height={size} />
      ) : (
        <div className="h-full w-full animate-pulse rounded-lg bg-neutral-200" />
      )}
    </div>
  );
}
