/* eslint-disable @next/next/no-img-element */
import { AndroidIcon, AppleIcon } from "./icons";

export function AppIcon({
  src,
  name,
  size = 56,
  platform = "android",
}: {
  src: string | null;
  name: string;
  size?: number;
  platform?: "android" | "ios";
}) {
  const Fallback = platform === "ios" ? AppleIcon : AndroidIcon;
  const style = { width: size, height: size, borderRadius: size * 0.24 };
  if (src) {
    return (
      <img
        src={src}
        alt={`${name} icon`}
        style={style}
        className="shrink-0 border border-line bg-surface-2 object-cover"
      />
    );
  }
  return (
    <span
      style={style}
      className="grid shrink-0 place-items-center bg-ink text-cream"
    >
      <Fallback className="h-1/2 w-1/2" />
    </span>
  );
}
