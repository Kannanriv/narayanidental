import { db } from "@/lib/db";

/** Atomically increments a named counter and returns the new value. */
export async function nextCounter(key: string): Promise<number> {
  const row = await db.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return row.value;
}

const pad = (n: number, w: number) => String(n).padStart(w, "0");

export const nextPatientCode = async () => `NDC-${pad(await nextCounter("patient"), 5)}`;
export const nextAppointmentCode = async () => `APT-${pad(await nextCounter("appointment"), 6)}`;
export const nextReceiptNumber = async () => `RCP-${pad(await nextCounter("receipt"), 6)}`;
export const nextPrescriptionCode = async () => `RX-${pad(await nextCounter("prescription"), 6)}`;
export const nextToken = (dateStr: string) => nextCounter(`token-${dateStr}`);

export async function nextInvoiceNumber(prefix = "INV") {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${pad(await nextCounter(`invoice-${year}`), 5)}`;
}
