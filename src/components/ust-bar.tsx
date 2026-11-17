import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cikisYap } from "@/lib/auth/eylemler";
import { tr } from "@/lib/i18n/tr";

/** Uygulama adı, kullanıcının adı ve çıkış düğmesi. */
export function UstBar({ ad }: { ad: string }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
        <span className="font-semibold">{tr.uygulama.ad}</span>
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm text-muted-foreground">{ad}</span>
          <form action={cikisYap}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut aria-hidden />
              {tr.ortak.cikis}
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
