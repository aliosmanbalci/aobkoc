"use client";

import { startTransition, useActionState, type FormEvent } from "react";

/**
 * useActionState + onSubmit. `<form action>` kullanıldığında React, işlem bitince formu sıfırlar;
 * hata mesajı gösterildiğinde kullanıcının girdikleri kaybolmasın diye form burada elle gönderilir.
 */
export function useFormEylemi<S>(eylem: (durum: S, formData: FormData) => Promise<S>, ilk: S) {
  const [durum, gonder, bekliyor] = useActionState<S, FormData>(
    eylem as (durum: Awaited<S>, formData: FormData) => Promise<S>,
    ilk as Awaited<S>,
  );

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => gonder(formData));
  }

  return [durum, onSubmit, bekliyor] as const;
}
