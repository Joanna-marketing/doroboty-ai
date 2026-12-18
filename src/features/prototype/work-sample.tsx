import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import { Textarea } from "@/components/ui/textarea";
import type { Application } from "./model";
import { usePrototype } from "./store";
import {
  sampleLabels,
  sampleMessages,
  workSampleReviewSchema,
  type WorkSample,
} from "./work-sample-model";

const labelOptions = sampleLabels.map((label) => ({ value: label, label }));
const messageOptions = sampleMessages.map(([id]) => ({ value: id, label: id }));
const points = ["0", "1", "2"].map((value) => ({ value, label: value }));

export function WorkSampleFields({
  value,
  onChange,
  disabled,
}: {
  value: WorkSample;
  onChange: (value: WorkSample) => void;
  disabled: boolean;
}) {
  function updateCorrection(index: number, patch: Partial<WorkSample["corrections"][number]>) {
    const corrections: WorkSample["corrections"] = [...value.corrections];
    corrections[index] = { ...corrections[index], ...patch };
    onChange({ ...value, corrections });
  }

  return (
    <fieldset className="grid gap-5" disabled={disabled}>
      <legend className="sr-only">Zadanie do próbki pracy</legend>
      <p>
        Asystent sklepu kieruje wiadomości do dwóch kolejek. Popraw dwie etykiety, zaproponuj zmianę
        i zaplanuj sprawdzenie jej efektu.
      </p>
      <p>
        <strong>Reklamacja</strong> oznacza konkretny problem z zamówieniem, także gdy klient
        jednocześnie pyta. <strong>Pytanie</strong> to prośba o informację lub instrukcję bez
        takiego problemu.
      </p>
      <ul className="grid gap-3" aria-label="Fikcyjne wiadomości od klientów">
        {sampleMessages.map(([id, message, label]) => (
          <li key={id} className="rounded-lg border p-3">
            <strong>{id}</strong> · {message}
            <p className="text-sm text-muted-foreground">Etykieta asystenta: {label}</p>
          </li>
        ))}
      </ul>
      {value.corrections.map((correction, index) => (
        <fieldset className="grid gap-3 rounded-lg border p-3" key={index}>
          <legend className="px-1">Korekta {index + 1}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field">
              <label htmlFor={`sample-message-${index}`}>Wiadomość</label>
              <FormSelect
                id={`sample-message-${index}`}
                value={correction.id}
                options={messageOptions}
                disabled={disabled}
                onValueChange={(id) => updateCorrection(index, { id: id as typeof correction.id })}
              />
            </div>
            <div className="field">
              <label htmlFor={`sample-label-${index}`}>Poprawna etykieta</label>
              <FormSelect
                id={`sample-label-${index}`}
                value={correction.label}
                options={labelOptions}
                disabled={disabled}
                onValueChange={(label) =>
                  updateCorrection(index, { label: label as typeof correction.label })
                }
              />
            </div>
          </div>
          <label className="field">
            Uzasadnienie korekty {index + 1}
            <Textarea
              rows={2}
              maxLength={2000}
              value={correction.reason}
              onChange={(event) => updateCorrection(index, { reason: event.target.value })}
            />
          </label>
        </fieldset>
      ))}
      <label className="field">
        Co zmienisz w automatyzacji?
        <Textarea
          rows={3}
          maxLength={2000}
          value={value.change}
          onChange={(event) => onChange({ ...value, change: event.target.value })}
        />
      </label>
      <label className="field">
        Jak sprawdzisz efekt?
        <Textarea
          rows={3}
          maxLength={2000}
          value={value.verification}
          onChange={(event) => onChange({ ...value, verification: event.target.value })}
        />
      </label>
      <p className="application-help">
        Porównaj działanie przed i po zmianie. Uwzględnij błędy w obu kategoriach.
      </p>
    </fieldset>
  );
}

export function WorkSampleRead({ sample }: { sample: WorkSample }) {
  return (
    <>
      <h3>Próbka pracy</h3>
      <ul className="grid gap-3">
        {sample.corrections.map(({ id, label, reason }) => (
          <li key={id}>
            <strong>
              {id} → {label}
            </strong>
            <p>{reason}</p>
          </li>
        ))}
      </ul>
      <h4>Proponowana zmiana</h4>
      <p>{sample.change}</p>
      <h4>Jak sprawdzić efekt</h4>
      <p>{sample.verification}</p>
    </>
  );
}

const axes = [
  ["diagnosis", "Diagnoza"],
  ["change", "Zmiana w automatyzacji"],
  ["verification", "Weryfikacja"],
] as const;

export function WorkSampleAssessment({ application }: { application: Application }) {
  const { run } = usePrototype();
  const saved = application.workSampleReview;
  const [scores, setScores] = useState({
    diagnosis: saved?.diagnosis.toString() ?? "",
    change: saved?.change.toString() ?? "",
    verification: saved?.verification.toString() ?? "",
  });
  const [note, setNote] = useState(saved?.note ?? "");
  const [message, setMessage] = useState("");
  const complete = Object.values(scores).every(Boolean);
  const review = workSampleReviewSchema.safeParse({
    diagnosis: Number(scores.diagnosis),
    change: Number(scores.change),
    verification: Number(scores.verification),
    note,
  });

  return (
    <section className="mt-5 grid gap-3 border-t pt-4" aria-label="Ocena próbki pracy">
      <h3>Ocena próbki pracy</h3>
      <details>
        <summary className="cursor-pointer">Pokaż klucz oceny</summary>
        <div className="grid gap-2 pt-2">
          <p>
            Poprawne korekty: Z02 → REKLAMACJA (brak kabla). Z04 → PYTANIE (procedura bez konkretnej
            reklamacji).
          </p>
          <p>
            <strong>Diagnoza:</strong> 0 — żadna poprawka; 1 — jedna trafna lub niepełne
            uzasadnienie; 2 — obie z uzasadnieniem.
          </p>
          <p>
            <strong>Zmiana:</strong> 0 — brak lub pogorszenie; 1 — jeden typ błędu; 2 — konkretna
            poprawka obu typów.
          </p>
          <p>
            <strong>Weryfikacja:</strong> 0 — brak porównania; 1 — tylko znane dane albo niepełne
            porównanie; 2 — nowe opisane dane i miary obu błędów przed i po.
          </p>
        </div>
      </details>
      <div className="grid gap-3 sm:grid-cols-3">
        {axes.map(([key, title]) => (
          <div key={key} className="field">
            <label htmlFor={`sample-score-${key}`}>{title}</label>
            <FormSelect
              id={`sample-score-${key}`}
              options={points}
              value={scores[key]}
              onValueChange={(value) => {
                setScores({ ...scores, [key]: value });
                setMessage("");
              }}
            />
          </div>
        ))}
      </div>
      <label className="field">
        Uzasadnienie oceny
        <Textarea
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setMessage("");
          }}
        />
      </label>
      <p aria-live="polite">
        Suma:{" "}
        {complete ? Object.values(scores).reduce((sum, score) => sum + Number(score), 0) : "—"}/6
      </p>
      <div>
        <Button
          type="button"
          disabled={!complete || !review.success}
          onClick={() => {
            if (
              review.success &&
              run({
                type: "review_work_sample",
                applicationId: application.id,
                review: review.data,
              })
            )
              setMessage("Ocena próbki została zapisana.");
          }}
        >
          Zapisz ocenę próbki
        </Button>
      </div>
      <p role="status">{message}</p>
    </section>
  );
}
