"use client";

import { useState } from "react";
import { OnayKutusu } from "@/components/form";
import { tr } from "@/lib/i18n/tr";

/** Aydınlatma metni, açık rıza ve 18 yaş altı için veli onayı kutuları. */
export function KvkkAlanlari() {
  const [resitDegil, setResitDegil] = useState(false);

  return (
    <fieldset className="grid gap-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">{tr.kvkk.baslik}</legend>

      <details className="text-sm">
        <summary className="cursor-pointer text-primary underline-offset-4 hover:underline">
          {tr.kvkk.metniGoster}
        </summary>
        <div className="mt-2 grid max-h-64 gap-2 overflow-y-auto rounded-md bg-muted p-3 text-xs leading-relaxed">
          <p className="font-medium">{tr.kvkk.metinBaslik}</p>
          {tr.kvkk.metin.map((paragraf) => (
            <p key={paragraf}>{paragraf}</p>
          ))}
        </div>
      </details>

      <OnayKutusu id="aydinlatma" required>
        {tr.kvkk.aydinlatma}
      </OnayKutusu>
      <OnayKutusu id="acikRiza" required>
        {tr.kvkk.acikRiza}
      </OnayKutusu>
      <OnayKutusu
        id="resitDegil"
        checked={resitDegil}
        onChange={(e) => setResitDegil(e.target.checked)}
      >
        {tr.kvkk.resitDegil}
      </OnayKutusu>
      {resitDegil && (
        <OnayKutusu id="veliOnayi" required>
          {tr.kvkk.veliOnayi}
        </OnayKutusu>
      )}
    </fieldset>
  );
}
