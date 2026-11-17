import { tr } from "@/lib/i18n/tr";

export default function HesapLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10">
      <p className="text-center text-sm font-medium text-muted-foreground">{tr.uygulama.ad}</p>
      {children}
    </main>
  );
}
