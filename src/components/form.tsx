import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Etiket + giriş kutusu + (isteğe bağlı) ipucu. */
export function Alan({
  id,
  etiket,
  ipucu,
  className,
  ...props
}: React.ComponentProps<"input"> & { id: string; etiket: string; ipucu?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiket}</Label>
      <Input
        id={id}
        name={props.name ?? id}
        aria-describedby={ipucu ? `${id}-ipucu` : undefined}
        className={cn("h-10", className)}
        {...props}
      />
      {ipucu && (
        <p id={`${id}-ipucu`} className="text-xs text-muted-foreground">
          {ipucu}
        </p>
      )}
    </div>
  );
}

/** Yerel <select> görünümü (giriş kutularıyla aynı). */
export const secimSinifi =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

/** Etiketli açılır liste (telefonda yerel seçiciyle açılır). */
export function Secim({
  id,
  etiket,
  ipucu,
  secenekler,
  bosSecenek,
  className,
  ...props
}: React.ComponentProps<"select"> & {
  id: string;
  etiket: string;
  ipucu?: string;
  secenekler: { deger: string; etiket: string }[];
  bosSecenek?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{etiket}</Label>
      <select
        id={id}
        name={props.name ?? id}
        aria-describedby={ipucu ? `${id}-ipucu` : undefined}
        className={cn(secimSinifi, className)}
        {...props}
      >
        {bosSecenek !== undefined && <option value="">{bosSecenek}</option>}
        {secenekler.map((s) => (
          <option key={s.deger} value={s.deger}>
            {s.etiket}
          </option>
        ))}
      </select>
      {ipucu && (
        <p id={`${id}-ipucu`} className="text-xs text-muted-foreground">
          {ipucu}
        </p>
      )}
    </div>
  );
}

/** Onay kutusu ve yanındaki metin. */
export function OnayKutusu({
  id,
  children,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { id: string; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="flex items-start gap-3 text-sm leading-snug">
      <input
        id={id}
        name={props.name ?? id}
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 accent-primary"
        {...props}
      />
      <span>{children}</span>
    </label>
  );
}

export function HataMesaji({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-300"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function BasariMesaji({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-300"
    >
      <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
