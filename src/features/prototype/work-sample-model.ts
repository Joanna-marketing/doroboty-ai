import { z } from "zod";

export const workSampleJobId = "20000000-0000-4000-8000-000000000004";

export const sampleMessages = [
  ["Z01", "Czy wysyłacie zamówienia do paczkomatów?", "PYTANIE"],
  ["Z02", "W paczce brakuje kabla z zestawu. Czy możecie go dosłać?", "PYTANIE"],
  ["Z03", "Kubek dotarł z pękniętym uchem. Chcę zgłosić uszkodzenie.", "REKLAMACJA"],
  ["Z04", "Czy ewentualną reklamację mogę złożyć przez formularz?", "REKLAMACJA"],
  ["Z05", "Gdzie sprawdzę przewidywany termin dostawy?", "PYTANIE"],
  ["Z06", "Zamówiłam zieloną lampę, a dostałam niebieską. Proszę o wymianę.", "REKLAMACJA"],
] as const;

export const sampleLabels = ["PYTANIE", "REKLAMACJA"] as const;
const draftText = z.string().trim().max(2000);
const requiredText = draftText.min(1);
const draftCorrection = z.object({
  id: z.enum(["", "Z01", "Z02", "Z03", "Z04", "Z05", "Z06"]),
  label: z.enum(["", ...sampleLabels]),
  reason: draftText,
});
export const draftWorkSampleSchema = z.object({
  corrections: z.tuple([draftCorrection, draftCorrection]),
  change: draftText,
  verification: draftText,
});
export const workSampleSchema = draftWorkSampleSchema.refine(
  ({ corrections, change, verification }) =>
    corrections[0].id !== corrections[1].id &&
    corrections.every(({ id, label, reason }) => id && label && reason) &&
    Boolean(change && verification),
);
export const workSampleReviewSchema = z.object({
  diagnosis: z.number().int().min(0).max(2),
  change: z.number().int().min(0).max(2),
  verification: z.number().int().min(0).max(2),
  note: requiredText,
  criterionNotes: z
    .object({ diagnosis: draftText, change: draftText, verification: draftText })
    .optional(),
});
export type WorkSample = z.infer<typeof workSampleSchema>;
export type WorkSampleReview = z.infer<typeof workSampleReviewSchema>;

export function newWorkSample(): WorkSample {
  return {
    corrections: [
      { id: "", label: "", reason: "" },
      { id: "", label: "", reason: "" },
    ],
    change: "",
    verification: "",
  };
}
