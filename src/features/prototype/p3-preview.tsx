import { Link } from "react-router";
import { BrandMark } from "@/features/public/brand-mark";
import { initialState, transition } from "./model";
import { RecruitingApplication } from "./recruiting-application";
import { PrototypeProvider, usePrototype } from "./store";
import { workSampleJobId } from "./work-sample-model";

const applicationId = "p3-preview-application";
const candidateId = "candidate-anna";
const recruiterId = "employer-brightlabs";

function createP3PreviewState() {
  let state = transition(initialState(), { type: "select_person", id: candidateId });
  state = transition(
    state,
    {
      type: "submit",
      jobId: workSampleJobId,
      notes: "",
      generated: "",
      answer:
        "Wdrożyłam asystenta wsparcia dla zespołu operacyjnego i pracowałam nad regułami przekazywania zgłoszeń. Chętnie pokażę, jak diagnozuję błędy i sprawdzam skutki zmian.",
      consent: true,
      workSample: {
        corrections: [
          { id: "Z02", label: "REKLAMACJA", reason: "W konkretnym zamówieniu brakuje kabla." },
          {
            id: "Z04",
            label: "PYTANIE",
            reason: "Klient pyta o procedurę, bez problemu z zamówieniem.",
          },
        ],
        change:
          "Najpierw sprawdzę, czy opis dotyczy konkretnego problemu z zamówieniem. Jeśli tak, wiadomość trafi do reklamacji. Pytanie o samą procedurę trafi do kolejki pytań.",
        verification: "Po tygodniu poproszę zespół o opinię o nowej regule.",
      },
    },
    "2026-12-09T09:00:00.000Z",
    applicationId,
  );
  state = transition(state, { type: "select_person", id: recruiterId });
  state = transition(
    state,
    { type: "stage", applicationId, stage: "reviewed", note: "" },
    "2026-12-09T10:00:00.000Z",
  );
  return transition(state, {
    type: "review_work_sample",
    applicationId,
    review: {
      diagnosis: 2,
      change: 2,
      verification: 0,
      note: "Trafne obie korekty i konkretna reguła. Brakuje porównania liczby błędów przed zmianą i po niej.",
      criterionNotes: {
        diagnosis: "Obie korekty wynikają z treści wiadomości.",
        change: "Reguła rozróżnia problem z zamówieniem i pytanie o procedurę.",
        verification: "Opinia zespołu nie pozwoli porównać błędów w obu wersjach.",
      },
    },
  });
}

function P3PreviewRecord() {
  const { state, error } = usePrototype();
  const application = state.applications.find((item) => item.id === applicationId)!;
  const recruiter = state.people.find((person) => person.id === recruiterId)!;

  return (
    <main className="main-content">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="brand">
          <BrandMark />
          Do Roboty Pilot
        </Link>
        <span className="text-sm text-muted-foreground">{recruiter.name} · BrightLabs</span>
      </div>
      <p className="prototype-notice mb-5 px-4 py-3">
        <strong>Podgląd P3 · fikcyjne zgłoszenie.</strong> Możesz zmienić ocenę lub zasymulować
        zaproszenie. Odświeżenie przywróci przykład.
      </p>
      {error && (
        <p role="alert" className="prototype-error">
          {error}
        </p>
      )}
      <RecruitingApplication application={application} preview />
    </main>
  );
}

export function P3Preview() {
  return (
    <PrototypeProvider createPreviewState={createP3PreviewState}>
      <P3PreviewRecord />
    </PrototypeProvider>
  );
}
