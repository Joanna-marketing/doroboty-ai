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
    <fieldset className="candidate-sample-fields" disabled={disabled}>
      <legend className="sr-only">Zadanie do próbki pracy</legend>
      <p className="candidate-sample-instructions">
        Asystent sklepu kieruje wiadomości do dwóch kolejek. Popraw dwie etykiety, zaproponuj zmianę
        i zaplanuj sprawdzenie jej efektu.
      </p>
      <div className="candidate-sample-columns">
        <section className="candidate-sample-reference" aria-labelledby="sample-reference-title">
          <h4 id="sample-reference-title">Wiadomości do sprawdzenia</h4>
          <p className="candidate-sample-rules">
            <strong>Reklamacja</strong> oznacza konkretny problem z zamówieniem, także gdy klient
            jednocześnie pyta. <strong>Pytanie</strong> to prośba o informację lub instrukcję bez
            takiego problemu.
          </p>
          <ul className="candidate-sample-messages" aria-label="Fikcyjne wiadomości od klientów">
            {sampleMessages.map(([id, message, label]) => (
              <li key={id}>
                <p>
                  <strong>{id}</strong> · {message}
                </p>
                <p className="candidate-sample-assistant-label">Etykieta asystenta: {label}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="candidate-sample-responses" aria-labelledby="sample-response-title">
          <h4 id="sample-response-title">Twoje odpowiedzi</h4>
          {value.corrections.map((correction, index) => (
            <fieldset className="candidate-sample-correction" key={index}>
              <legend>Korekta {index + 1}</legend>
              <div className="candidate-sample-selects">
                <div className="field">
                  <label htmlFor={`sample-message-${index}`}>Wiadomość</label>
                  <FormSelect
                    id={`sample-message-${index}`}
                    value={correction.id}
                    options={messageOptions}
                    disabled={disabled}
                    onValueChange={(id) =>
                      updateCorrection(index, { id: id as typeof correction.id })
                    }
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
        </section>
      </div>
    </fieldset>
  );
}

export function WorkSampleRead({ sample }: { sample: WorkSample }) {
  return (
    <section className="work-sample-evidence" aria-labelledby="sample-answers-title">
      <header className="work-sample-evidence-heading">
        <h3 id="sample-answers-title">Próbka pracy</h3>
        <p className="work-sample-help">
          Zadanie polegało na poprawieniu dwóch etykiet wiadomości i sprawdzeniu proponowanej zmiany
          w automatyzacji.
        </p>
      </header>
      <ul className="work-sample-answers" aria-label="Korekty etykiet">
        {sample.corrections.map(({ id, label, reason }) => (
          <li key={id}>
            <strong className="work-sample-label">
              {id} → {label}
            </strong>
            <p>{reason}</p>
          </li>
        ))}
      </ul>
      <div className="work-sample-response">
        <h4>Proponowana zmiana</h4>
        <p>{sample.change}</p>
      </div>
      <div className="work-sample-response">
        <h4>Jak sprawdzić efekt</h4>
        <p>{sample.verification}</p>
      </div>
    </section>
  );
}

const axes = [
  ["diagnosis", "Diagnoza", "Czy korekty i ich uzasadnienia są trafne?"],
  ["change", "Zmiana w automatyzacji", "Czy zmiana uwzględnia oba typy błędów?"],
  ["verification", "Weryfikacja", "Czy test porównuje wynik przed zmianą i po niej?"],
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
  const [criterionNotes, setCriterionNotes] = useState(
    saved?.criterionNotes ?? { diagnosis: "", change: "", verification: "" },
  );
  const [message, setMessage] = useState("");
  const complete = Object.values(scores).every(Boolean);
  const total = complete
    ? Object.values(scores).reduce((sum, score) => sum + Number(score), 0)
    : "—";
  const isSaved =
    saved &&
    saved.note === note.trim() &&
    axes.every(
      ([key]) =>
        saved[key].toString() === scores[key] &&
        (saved.criterionNotes?.[key] ?? "") === criterionNotes[key].trim(),
    );
  const review = workSampleReviewSchema.safeParse({
    diagnosis: Number(scores.diagnosis),
    change: Number(scores.change),
    verification: Number(scores.verification),
    note,
    criterionNotes,
  });

  return (
    <section className="work-sample-assessment" aria-labelledby="sample-assessment-title">
      <header className="work-sample-review-heading">
        <div className="work-sample-review-title">
          <h3 id="sample-assessment-title">Ocena próbki pracy</h3>
          {isSaved && <span className="work-sample-tag">Zapisana</span>}
        </div>
        <p className="work-sample-help">
          Przyznaj od 0 do 2 punktów za każde kryterium. Zapis oceny nie zmienia etapu rekrutacji.
        </p>
        <p className="work-sample-total" aria-live="polite">
          Suma: {total}/6
        </p>
      </header>
      <details className="work-sample-key">
        <summary>Pokaż klucz oceny</summary>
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
      <div className="work-sample-criteria">
        {axes.map(([key, title, description]) => (
          <div key={key} className="work-sample-criterion field">
            <div>
              <label htmlFor={`sample-score-${key}`}>{title}</label>
              <span className="work-sample-help" id={`sample-criterion-${key}`}>
                {description}
              </span>
            </div>
            <FormSelect
              id={`sample-score-${key}`}
              ariaDescribedBy={`sample-criterion-${key}`}
              placeholder="—"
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
      <details className="work-sample-key work-sample-notes">
        <summary>Uzasadnienia poszczególnych kryteriów</summary>
        <div className="grid gap-3">
          {axes.map(([key, title]) => (
            <label key={key} className="field">
              {title}
              <Textarea
                rows={2}
                maxLength={2000}
                value={criterionNotes[key]}
                onChange={(event) => {
                  setCriterionNotes({ ...criterionNotes, [key]: event.target.value });
                  setMessage("");
                }}
              />
            </label>
          ))}
        </div>
      </details>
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
      <div>
        <Button
          className="work-sample-save"
          type="button"
          disabled={!complete || !review.success}
          onClick={async () => {
            if (
              review.success &&
              (await run({
                type: "review_work_sample",
                applicationId: application.id,
                review: review.data,
              }))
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
