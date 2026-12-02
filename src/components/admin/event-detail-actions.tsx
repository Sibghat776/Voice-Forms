"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { EventFormDialog } from "./events-manager";

export function EventDetailActions({
  event,
}: {
  event: {
    id: string;
    name: string;
    slug: string;
    description: string;
    status: "active" | "archived";
    startDate: string | null;
    endDate: string | null;
    formCount: number;
    publishedForms: number;
    responseCount: number;
    createdAt: string;
  };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} icon={<Pencil className="size-4" />}>
        Edit event
      </Button>
      <EventFormDialog open={open} onClose={() => setOpen(false)} onSaved={() => router.refresh()} event={event} />
    </>
  );
}
