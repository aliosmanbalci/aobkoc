import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { tr } from "@/lib/i18n/tr";
import { OgrenciEkleFormu } from "./ogrenci-ekle-formu";

export const metadata: Metadata = { title: tr.koc.form.baslik };

export default function OgrenciEkleSayfasi() {
  return (
    <div className="mx-auto grid w-full max-w-xl gap-4">
      <Link
        href="/koc"
        className={buttonVariants({ variant: "ghost", size: "sm", className: "justify-self-start" })}
      >
        <ArrowLeft aria-hidden />
        {tr.koc.listeyeDon}
      </Link>
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{tr.koc.form.baslik}</CardTitle>
          <CardDescription>{tr.koc.form.aciklama}</CardDescription>
        </CardHeader>
        <CardContent>
          <OgrenciEkleFormu />
        </CardContent>
      </Card>
    </div>
  );
}
