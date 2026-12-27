"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SectionFormPageProps {
  sections: { id: string; title: string }[];
  children: ReactNode;
  dirty: boolean;
  pending: boolean;
  onSave: () => void;
  onCancel: () => void;
  saveLabel?: string;
  footerNote?: ReactNode;
}

export function SectionFormPage({
  sections,
  children,
  dirty,
  pending,
  onSave,
  onCancel,
  saveLabel,
  footerNote,
}: SectionFormPageProps) {
  const t = useTranslations("shared.kit.sectionForm");
  const [active, setActive] = useState(sections[0]?.id ?? "");

  // Mientras la persona no se desplace, manda la sección que eligió en el
  // índice: una sección corta al final nunca llega a la parte alta.
  const pickedRef = useRef(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        if (pickedRef.current) return;
        const first = sections.find((section) => visible.has(section.id));
        if (first) setActive(first.id);
      },
      // El margen de arriba deja fuera la cola de la sección anterior, que
      // asoma bajo la barra (`scroll-mt-20` = 80 px).
      { rootMargin: "-72px 0px -60% 0px" },
    );
    for (const section of sections) {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [sections]);

  useEffect(() => {
    const release = () => {
      pickedRef.current = false;
    };
    const events = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    for (const name of events) {
      window.addEventListener(name, release, { passive: true, capture: true });
    }
    return () => {
      for (const name of events) {
        window.removeEventListener(name, release, { capture: true });
      }
    };
  }, []);

  return (
    <div data-slot="section-form-page" className="flex flex-col">
      <div className="grid gap-7 pb-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label={t("sections")} className="hidden lg:block">
          <ul className="sticky top-20 space-y-0.5">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-current={active === section.id ? "location" : undefined}
                  onClick={() => {
                    pickedRef.current = true;
                    setActive(section.id);
                  }}
                  className={cn(
                    "block h-8 truncate rounded-lg px-2.5 text-sm leading-8 text-muted-foreground transition-colors hover:text-foreground",
                    active === section.id && "bg-primary-soft font-medium text-primary-soft-foreground",
                  )}
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-8">{children}</div>
      </div>
      <div
        data-slot="section-form-savebar"
        className="sticky bottom-0 z-10 flex items-center justify-between gap-2 border-t bg-background px-4 py-3 sm:px-7"
      >
        <p className="text-sm text-muted-foreground">
          {footerNote ?? (dirty ? t("unsaved") : null)}
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={onSave} loading={pending} disabled={pending}>
            {saveLabel ?? t("save")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function FormSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 space-y-4 border-t pt-6 first:border-t-0 first:pt-0">
      <div className="space-y-1">
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
