import { tr } from "@/lib/i18n/tr";

export function Yukleniyor() {
  return (
    <p role="status" className="p-4 text-sm text-muted-foreground">
      {tr.ortak.yukleniyor}
    </p>
  );
}
