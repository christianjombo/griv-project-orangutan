import { useState } from "react";
import {
  addPlace,
  BUSINESS_ACTIVITIES,
  getActivityOption,
  removePlace,
  renamePlace,
  setPlacementVip,
  togglePlacement,
  type BusinessOnboardingDraft,
  type LocalOrganization,
} from "@/lib/onboarding";
import type { Category } from "@/lib/sim/rebuild/model";

type Patch = (patch: Partial<BusinessOnboardingDraft>) => void;

export function StepHeading({ title, lead }: { title: string; lead?: string }) {
  return (
    <header>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      {lead && <p className="mt-2 text-muted-foreground">{lead}</p>}
    </header>
  );
}

const chip =
  "rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const chipOff = "bg-cream text-foreground hover:bg-accent";
const chipOn = "bg-success text-foreground";

export function isRegisteredAnswer(draft: BusinessOnboardingDraft): "registered" | "not_yet" | null {
  if (!draft.legalStructure) return null;
  return draft.legalStructure === "individual" ? "not_yet" : "registered";
}

export function NameStep({ draft, onPatch }: { draft: BusinessOnboardingDraft; onPatch: Patch }) {
  const answer = isRegisteredAnswer(draft);
  return (
    <div className="max-w-xl">
      <StepHeading title="What is your business called?" lead="Use the name your customers know." />
      <label htmlFor="business-name" className="mt-9 block text-sm font-semibold">
        Business name
      </label>
      <input
        id="business-name"
        className="field mt-2 h-14 text-lg"
        value={draft.businessName}
        onChange={(e) => onPatch({ businessName: e.target.value })}
        maxLength={120}
        autoComplete="organization"
      />

      <p id="registered-question" className="mt-8 text-sm">
        <span className="font-semibold">Is it registered?</span>{" "}
        <span className="text-muted-foreground">You can answer later</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="registered-question">
        <button
          type="button"
          aria-pressed={answer === "registered"}
          className={`${chip} ${answer === "registered" ? chipOn : chipOff}`}
          onClick={() =>
            onPatch({ legalStructure: answer === "registered" ? "" : "registered_business" })
          }
        >
          Registered
        </button>
        <button
          type="button"
          aria-pressed={answer === "not_yet"}
          className={`${chip} ${answer === "not_yet" ? chipOn : chipOff}`}
          onClick={() => onPatch({ legalStructure: answer === "not_yet" ? "" : "individual" })}
        >
          Not yet
        </button>
      </div>
    </div>
  );
}

function AddPlace({
  label,
  draft,
  onPatch,
}: {
  label: string;
  draft: BusinessOnboardingDraft;
  onPatch: Patch;
}) {
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const submit = () => {
    if (!name.trim()) return;
    const next = addPlace(draft, crypto.randomUUID(), name);
    if (!next) {
      setProblem("You already added that place.");
      return;
    }
    onPatch(next);
    setName("");
    setProblem("");
  };
  return (
    <form
      className="mt-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="new-place" className="block text-sm text-muted-foreground">
        {label}
      </label>
      <div className="mt-2 flex max-w-md gap-2">
        <input
          id="new-place"
          className="field min-w-0 flex-1"
          placeholder="Town or branch name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setProblem("");
          }}
          maxLength={60}
        />
        <button type="submit" className="btn btn-dark shrink-0">
          Add place
        </button>
      </div>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}

function PlaceHeader({
  place,
  draft,
  onPatch,
}: {
  place: { id: string; name: string };
  draft: BusinessOnboardingDraft;
  onPatch: Patch;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(place.name);
  const commit = () => {
    const next = renamePlace(draft, place.id, value);
    if (next) onPatch(next);
    setEditing(false);
  };
  return (
    <div className="min-w-0">
      {editing ? (
        <input
          aria-label={`New name for ${place.name}`}
          className="field h-9"
          value={value}
          autoFocus
          maxLength={60}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
        />
      ) : (
        <p className="truncate text-lg font-medium">{place.name}</p>
      )}
      <div className="mt-1.5 flex gap-4 text-sm font-semibold">
        <button
          type="button"
          aria-label={`Rename ${place.name}`}
          className="underline underline-offset-4 hover:text-primary"
          onClick={() => {
            setValue(place.name);
            setEditing(true);
          }}
        >
          Rename
        </button>
        <button
          type="button"
          aria-label={`Remove ${place.name}`}
          className="underline underline-offset-4 hover:text-primary"
          onClick={() => onPatch(removePlace(draft, place.id))}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

export function WhatWhereStep({
  draft,
  onPatch,
}: {
  draft: BusinessOnboardingDraft;
  onPatch: Patch;
}) {
  const toggleActivity = (id: Category) => {
    const on = draft.activities.includes(id);
    onPatch({
      activities: on ? draft.activities.filter((a) => a !== id) : [...draft.activities, id],
    });
  };
  const columns = `minmax(9rem,14rem) repeat(${draft.places.length}, minmax(11rem,1fr))`;

  return (
    <div>
      <StepHeading title="What do you run, and where?" />
      <p id="what-you-run" className="mt-8 text-sm">
        <span className="font-semibold">What you run</span>{" "}
        <span className="text-muted-foreground">Pick everything that applies</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="what-you-run">
        {BUSINESS_ACTIVITIES.map((activity) => {
          const on = draft.activities.includes(activity.id);
          return (
            <button
              key={activity.id}
              type="button"
              aria-pressed={on}
              className={`${chip} ${on ? chipOn : chipOff}`}
              onClick={() => toggleActivity(activity.id)}
            >
              {activity.label}
            </button>
          );
        })}
      </div>

      {draft.places.length === 0 ? (
        <section className="mt-9">
          <h2 className="text-sm font-semibold">Where you are</h2>
          <div className="-mt-3">
            <AddPlace label="Your first place" draft={draft} onPatch={onPatch} />
          </div>
        </section>
      ) : (
        <section className="mt-9">
          <h2 className="text-sm font-semibold">Where each one runs</h2>
          <div className="mt-3 overflow-x-auto pb-1">
            <div style={{ "--cols": columns } as React.CSSProperties}>
              <div className="grid gap-x-2 gap-y-4 border-b pb-3 md:grid-cols-(--cols) md:items-end">
                <p className="hidden text-xs text-muted-foreground md:block">You run</p>
                {draft.places.map((place) => (
                  <PlaceHeader key={place.id} place={place} draft={draft} onPatch={onPatch} />
                ))}
              </div>
              {draft.activities.length === 0 && (
                <p className="border-b py-4 text-sm text-muted-foreground">
                  Pick what you run above, then choose where it runs.
                </p>
              )}
              {draft.activities.map((activityId) => {
                const activity = getActivityOption(activityId);
                return (
                  <div
                    key={activityId}
                    className="grid gap-2 border-b py-3 md:grid-cols-(--cols) md:items-start"
                  >
                    <p className="text-sm font-semibold md:py-3">{activity.label}</p>
                    {draft.places.map((place) => {
                      const placement = draft.placements.find(
                        (p) => p.activity === activityId && p.placeId === place.id,
                      );
                      return (
                        <div key={place.id} className="min-w-0">
                          <button
                            type="button"
                            aria-pressed={Boolean(placement)}
                            aria-label={`${activity.label} runs in ${place.name}`}
                            onClick={() => onPatch(togglePlacement(draft, activityId, place.id))}
                            className={`w-full rounded-lg border-2 px-4 py-2.5 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                              placement
                                ? "border-foreground bg-highlight text-foreground"
                                : "border-dashed border-input text-muted-foreground hover:border-foreground hover:text-foreground"
                            }`}
                          >
                            <span className="md:hidden">{place.name}: </span>
                            {placement ? "Runs here" : "Tap if it runs here"}
                          </button>
                          {placement && activityId === "bar" && (
                            <label className="mt-2.5 flex items-center gap-2.5 px-1 text-sm">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-foreground"
                                checked={placement.vip}
                                onChange={(e) =>
                                  onPatch(setPlacementVip(draft, place.id, e.target.checked))
                                }
                              />
                              With VIP area
                              <span className="sr-only"> in {place.name}</span>
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          <AddPlace label="Add another place" draft={draft} onPatch={onPatch} />
        </section>
      )}
    </div>
  );
}

const GROUP_OPTIONS = [
  { id: "independent", label: "No, just this one" },
  { id: "new", label: "Yes, start a group" },
  { id: "existing", label: "Yes, add it to a group already on Griv" },
] as const;

export function GroupStep({
  draft,
  onPatch,
  groups,
  userId,
}: {
  draft: BusinessOnboardingDraft;
  onPatch: Patch;
  groups: LocalOrganization[];
  userId: string;
}) {
  const chosen = draft.organizationChoiceMade ? draft.organizationChoice : null;
  const selectedGroup = groups.find((g) => g.id === draft.existingOrganizationId);
  const needsApproval =
    selectedGroup !== undefined &&
    selectedGroup.ownerUserId !== userId &&
    !selectedGroup.members.some(
      (m) => m.userId === userId && m.status === "Active" && m.role !== "member",
    );

  return (
    <div className="max-w-xl">
      <StepHeading
        title="Do you own other businesses too?"
        lead="A group lets you compare them. Each keeps its own money, stock and staff."
      />
      <div className="mt-8 space-y-3" role="radiogroup" aria-label="Do you own other businesses too?">
        {GROUP_OPTIONS.map((option) => {
          const on = chosen === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() =>
                onPatch({
                  organizationChoiceMade: true,
                  organizationChoice: option.id,
                  ...(option.id !== "existing" ? { existingOrganizationId: "" } : {}),
                  ...(option.id !== "new" ? { newOrganizationName: "" } : {}),
                })
              }
              className={`flex w-full items-center gap-3.5 rounded-xl border-2 px-5 py-4 text-left font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                on ? "border-foreground bg-highlight" : "border-border bg-card hover:border-foreground"
              }`}
            >
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                  on ? "border-foreground" : "border-muted-foreground"
                }`}
              >
                {on && <span className="h-2.5 w-2.5 rounded-full bg-foreground" />}
              </span>
              {option.label}
            </button>
          );
        })}
      </div>

      {chosen === "new" && (
        <div className="mt-5">
          <label htmlFor="group-name" className="block text-sm font-semibold">
            Group name
          </label>
          <input
            id="group-name"
            className="field mt-2 h-12"
            value={draft.newOrganizationName}
            onChange={(e) => onPatch({ newOrganizationName: e.target.value })}
            maxLength={120}
          />
        </div>
      )}

      {chosen === "existing" &&
        (groups.length === 0 ? (
          <p className="mt-5 rounded-xl bg-cream px-5 py-4 text-sm">
            You&apos;re not part of a group on Griv yet. Start a group instead, or ask the
            group&apos;s owner to add you and come back.
          </p>
        ) : (
          <div className="mt-5">
            <p id="which-group" className="text-sm font-semibold">
              Which group?
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="which-group">
              {groups.map((group) => {
                const on = draft.existingOrganizationId === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`${chip} ${on ? chipOn : chipOff}`}
                    onClick={() => onPatch({ existingOrganizationId: group.id })}
                  >
                    {group.name}
                  </button>
                );
              })}
            </div>
            {needsApproval && (
              <p className="mt-3 text-sm text-muted-foreground">
                The group&apos;s owner will need to approve this before it shows in the group.
              </p>
            )}
          </div>
        ))}
    </div>
  );
}

export function ReviewStep({
  draft,
  groupName,
  onChange,
}: {
  draft: BusinessOnboardingDraft;
  groupName: string | null;
  onChange: (step: number) => void;
}) {
  const answer = isRegisteredAnswer(draft);
  const rows: { key: string; label: string; lines: React.ReactNode[]; step: number }[] = [
    {
      key: "business",
      label: "Business",
      lines: [
        `${draft.businessName.trim()}${
          answer === "registered" ? ", registered" : answer === "not_yet" ? ", not registered yet" : ""
        }`,
      ],
      step: 0,
    },
    ...draft.places.map((place) => ({
      key: place.id,
      label: place.name,
      lines: draft.placements
        .filter((p) => p.placeId === place.id)
        .map((p) => (
          <>
            {getActivityOption(p.activity).label}
            {p.vip && <span className="font-normal"> (with VIP area)</span>}
          </>
        )),
      step: 1,
    })),
    { key: "group", label: "Group", lines: [groupName ?? "No group, just this business"], step: 2 },
  ];
  return (
    <div>
      <StepHeading
        title="Does this look right?"
        lead="Change anything now, or later from your workspace."
      />
      <dl className="mt-8">
        {rows.map((row) => (
          <div
            key={row.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b py-4"
          >
            <div className="min-w-0">
              <dt className="text-sm text-muted-foreground">{row.label}</dt>
              {row.lines.map((line, i) => (
                <dd key={i} className="mt-0.5 font-semibold wrap-break-word">
                  {line}
                </dd>
              ))}
            </div>
            <button
              type="button"
              aria-label={`Change ${row.label}`}
              onClick={() => onChange(row.step)}
              className="text-sm font-semibold underline underline-offset-4 hover:text-primary"
            >
              Change
            </button>
          </div>
        ))}
      </dl>
    </div>
  );
}
