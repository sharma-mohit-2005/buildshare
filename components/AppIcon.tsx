/* eslint-disable @next/next/no-img-element */
import { AndroidIcon } from "./icons";

export function AppIcon({
  src,
  name,
  size = 56,
}: {
  src: string | null;
  name: string;
  size?: number;
}) {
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
      className="grid shrink-0 place-items-center border border-line bg-accent-soft text-accent"
    >
      <AndroidIcon className="h-1/2 w-1/2" />
    </span>
  );
}
