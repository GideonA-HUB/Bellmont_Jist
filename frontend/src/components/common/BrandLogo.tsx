import { useAssets } from "../../stores/assets";

type Props = {
  variant?: "primary" | "light" | "dark";
  className?: string;
};

const DEFAULT_MARK = {
  primary: "/brand/btb-mark.svg",
  light: "/brand/btb-mark-light.svg",
  dark: "/brand/btb-mark.svg",
};

export default function BrandLogo({ variant = "primary", className }: Props) {
  const assets = useAssets((state) => state.assets);
  const key = variant === "light" ? "logo_light" : variant === "dark" ? "logo_dark" : "logo_primary";
  const asset = assets[key] || assets.logo_primary;
  if (asset?.url) {
    return <img className={`brand-logo ${className || ""}`.trim()} src={asset.url} alt={asset.alt || "Bellmont Trust Bank"} />;
  }
  return (
    <span className={`brand ${variant === "light" ? "brand-on-dark" : ""} ${className || ""}`.trim()}>
      <img src={DEFAULT_MARK[variant]} alt="" />
      <span translate="no">Bellmont Trust Bank</span>
    </span>
  );
}
