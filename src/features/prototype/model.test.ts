import { describe, expect, it } from "vitest";
import { initialState, transition, stateSchema, type State } from "./model";
import { newWorkSample, workSampleJobId, type WorkSample } from "./work-sample-model";
const time = "2026-11-03T10:00:00.000Z";
function as(state: State, id: string) {
  return transition(state, { type: "select_person", id });
}
function submitted() {
  const s = as(initialState(), "candidate-anna");
  return transition(
    s,
    {
      type: "submit",
      jobId: s.jobs[0].id,
      notes: "Original notes",
      generated: "Generated copy",
      answer: "Approved application with sufficient context.",
      consent: true,
    },
    time,
    "application-anna",
  );
}
describe("coherent browser scenario", () => {
  it("requires approval and prevents duplicate applications", () => {
    const s = as(initialState(), "candidate-anna");
    const input = {
      type: "submit" as const,
      jobId: s.jobs[0].id,
      notes: "",
      generated: "",
      answer: "Approved application with sufficient context.",
      consent: false,
    };
    expect(() => transition(s, input, time)).toThrow("Zatwierdź");
    expect(() => transition(submitted(), { ...input, consent: true }, time)).toThrow("już wysłana");
    expect(s.applications).toHaveLength(1);
  });
  it("preserves approved sources while profile and notes evolve", () => {
    const s = submitted();
    const app = s.applications.at(-1)!;
    const changed = transition(s, {
      type: "profile",
      value: {
        name: "Updated Name",
        headline: "Updated Headline",
        bio: "Changed",
        location: "Wrocław",
      },
    });
    expect(changed.applications.at(-1)).toEqual(app);
    expect(app.candidateName).toBe("Anna Kowalska");
    expect(app.sourceNotes).toBe("Original notes");
    expect(app.generatedAnswer).toBe("Generated copy");
  });
  it("supports employer review through conversation and continuation without skipping stages", () => {
    let s = as(submitted(), "employer-brightlabs");
    expect(() =>
      transition(
        s,
        { type: "stage", applicationId: "application-anna", stage: "continued", note: "" },
        time,
      ),
    ).toThrow();
    for (const stage of [
      "reviewed",
      "interview_invited",
      "first_conversation_held",
      "continued",
      "hired",
    ] as const)
      s = transition(
        s,
        { type: "stage", applicationId: "application-anna", stage, note: "Employer note" },
        time,
      );
    expect(s.applications.at(-1)?.stage).toBe("hired");
    expect(s.applications.at(-1)?.events).toHaveLength(6);
  });
  it("rejects another employer’s stage writes and another candidate’s withdrawal", () => {
    expect(() =>
      transition(
        as(submitted(), "employer-northstar"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    expect(() =>
      transition(
        as(submitted(), "candidate-marek"),
        { type: "withdraw", applicationId: "application-anna" },
        time,
      ),
    ).toThrow();
  });
  it("makes withdrawal terminal and keeps drafts and saved jobs person-specific", () => {
    let s = submitted();
    s = transition(s, { type: "withdraw", applicationId: "application-anna" }, time);
    expect(() =>
      transition(
        as(s, "employer-brightlabs"),
        { type: "stage", applicationId: "application-anna", stage: "reviewed", note: "" },
        time,
      ),
    ).toThrow();
    s = transition(s, {
      type: "draft",
      jobId: s.jobs[1].id,
      notes: "Notes",
      generated: "Output",
      answer: "Edited",
    });
    s = transition(s, { type: "toggle_saved", jobId: s.jobs[1].id });
    expect(s.drafts[0].candidateId).toBe("candidate-anna");
    expect(s.saved[0].candidateId).toBe("candidate-anna");
  });
  it("validates broken references, duplicate submissions and invalid histories on import", () => {
    const s = submitted();
    s.applications.push({ ...s.applications.at(-1)!, id: "another-id" });
    expect(stateSchema.safeParse(s).success).toBe(false);
    const broken = submitted();
    broken.applications.at(-1)!.events.push({ stage: "hired", at: time, note: "" });
    broken.applications.at(-1)!.stage = "hired";
    expect(stateSchema.safeParse(broken).success).toBe(false);
    const unknown = initialState();
    unknown.jobs[0].companyId = "missing";
    expect(stateSchema.safeParse(unknown).success).toBe(false);
  });
  it("only publishes own-company jobs and keeps submitted job snapshots unchanged", () => {
    const state = as(submitted(), "employer-brightlabs");
    const updated = { ...state.jobs[0], title: "Updated public role" };
    const result = transition(state, { type: "publish", job: updated });
    expect(result.jobs[0].title).toBe("Updated public role");
    expect(result.applications.at(-1)?.jobTitle).toBe("AI Product Manager");
    expect(() =>
      transition(as(state, "employer-northstar"), { type: "publish", job: updated }),
    ).toThrow();
    expect(() =>
      transition(state, { type: "publish", job: { ...updated, salaryMin: 500, salaryMax: 1 } }),
    ).toThrow();
  });
});

describe("optional work sample", () => {
  const workSample: WorkSample = {
    corrections: [
      { id: "Z02", label: "REKLAMACJA", reason: "Missing part." },
      { id: "Z04", label: "PYTANIE", reason: "Question about the process." },
    ],
    change: "Distinguish specific problems from questions about procedures.",
    verification: "Compare both types of errors on new examples.",
  };
  const submission = {
    type: "submit",
    jobId: workSampleJobId,
    notes: "",
    generated: "",
    answer: "I compare both directions of classification errors.",
    consent: true,
  } as const;

  it("allows a partial draft and a sample-free application, but rejects incomplete submissions", () => {
    const candidate = as(initialState(), "candidate-anna");
    const partial = newWorkSample();
    const draft = transition(candidate, { ...submission, type: "draft", workSample: partial });
    expect(draft.drafts[0].workSample).toEqual(partial);
    expect(() => transition(draft, { ...submission, workSample: partial })).toThrow();
    expect(transition(draft, submission).applications.at(-1)?.workSample).toBeUndefined();
    expect(() =>
      transition(candidate, { ...submission, jobId: candidate.jobs[0].id, workSample }),
    ).toThrow();
  });

  it("stores a snapshot and lets only the relevant company assess it without changing stage", () => {
    const candidate = as(initialState(), "candidate-anna");
    const submitted = transition(
      candidate,
      { ...submission, workSample },
      time,
      "work-sample-demo",
    );
    const action = {
      type: "review_work_sample",
      applicationId: "work-sample-demo",
      review: { diagnosis: 0, change: 1, verification: 2, note: "Manual assessment." },
    } as const;
    expect(() => transition(as(submitted, "employer-northstar"), action)).toThrow();
    const result = transition(as(submitted, "employer-brightlabs"), action);
    const application = result.applications.at(-1);
    expect(application?.workSample).toEqual(workSample);
    expect(application?.workSampleReview).toEqual(action.review);
    expect(application?.stage).toBe("submitted");
    expect(stateSchema.parse(JSON.parse(JSON.stringify(result))).applications.at(-1)).toEqual(
      application,
    );
  });
});
