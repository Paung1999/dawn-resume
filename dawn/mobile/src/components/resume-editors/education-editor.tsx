import { useState } from "react";
import { educationEntryError, entryHasContent, makeId, moveItem } from "@/lib/resume-edit";
import type { BuilderEducationEntry } from "@/lib/types";
import { Button } from "../button";
import { TextField } from "../text-field";
import { EntryCard, OrderButtons, ToggleRow } from "./shared";

const MAX_ENTRIES = 30;

export function EducationEditor({ value, onChange }: { value: BuilderEducationEntry[]; onChange: (value: BuilderEducationEntry[]) => void }) {
  const [openId, setOpenId] = useState<string | null>(value.length === 1 ? value[0].id : null);
  const update = (id: string, patch: Partial<BuilderEducationEntry>) => onChange(value.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));

  function add() {
    const id = makeId("education");
    onChange([...value, { id }]);
    setOpenId(id);
  }

  return (
    <>
      {value.map((entry, index) => (
        <EntryCard
          key={entry.id}
          title={entry.degree || entry.institution || "New education"}
          subtitle={entry.degree ? entry.institution : undefined}
          warning={educationEntryError(entry)}
          open={openId === entry.id}
          onToggle={() => setOpenId((current) => current === entry.id ? null : entry.id)}
          buttons={(
            <OrderButtons
              name={entry.degree || `education ${index + 1}`}
              caption="This whole entry"
              index={index}
              count={value.length}
              hasContent={entryHasContent(entry)}
              onMove={(direction) => onChange(moveItem(value, index, direction))}
              onRemove={() => onChange(value.filter((item) => item.id !== entry.id))}
            />
          )}
        >
          <TextField label="Degree or qualification" value={entry.degree ?? ""} onChangeText={(degree) => update(entry.id, { degree })} maxLength={180} placeholder="Bachelor of Science" />
          <TextField label="Institution" value={entry.institution ?? ""} onChangeText={(institution) => update(entry.id, { institution })} maxLength={180} placeholder="University name" />
          <TextField label="Field of study" value={entry.fieldOfStudy ?? ""} onChangeText={(fieldOfStudy) => update(entry.id, { fieldOfStudy })} maxLength={180} placeholder="Computer science" />
          <TextField label="Location" value={entry.location ?? ""} onChangeText={(location) => update(entry.id, { location })} maxLength={160} placeholder="City, country" />
          <TextField label="Start date" value={entry.startDate ?? ""} onChangeText={(startDate) => update(entry.id, { startDate })} maxLength={40} placeholder="2019" />
          <ToggleRow label="This education is in progress" value={entry.inProgress ?? false} onChange={(inProgress) => update(entry.id, { inProgress })} />
          {entry.inProgress ? null : <TextField label="End date" value={entry.endDate ?? ""} onChangeText={(endDate) => update(entry.id, { endDate })} maxLength={40} placeholder="2023" />}
          <TextField label="Coursework, honors, or description (optional)" value={entry.details ?? ""} onChangeText={(details) => update(entry.id, { details })} maxLength={2000} multiline style={{ minHeight: 100 }} />
        </EntryCard>
      ))}
      {value.length < MAX_ENTRIES ? <Button label="Add education" icon="plus" variant="secondary" onPress={add} /> : null}
    </>
  );
}
