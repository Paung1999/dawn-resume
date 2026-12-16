import { makeId, moveItem, type SkillGroupDraft } from "@/lib/resume-edit";
import { Button } from "../button";
import { TextField } from "../text-field";
import { Card } from "../ui";
import { OrderButtons } from "./shared";

const MAX_GROUPS = 30;

export function SkillsEditor({ value, onChange }: { value: SkillGroupDraft[]; onChange: (value: SkillGroupDraft[]) => void }) {
  const update = (id: string, patch: Partial<SkillGroupDraft>) => onChange(value.map((group) => group.id === id ? { ...group, ...patch } : group));
  return (
    <>
      {value.map((group, index) => {
        const position = value.length > 1 ? ` ${index + 1}` : "";
        return (
          <Card key={group.id}>
            <TextField label={`Category${position} (optional)`} value={group.category} onChangeText={(category) => update(group.id, { category })} maxLength={100} placeholder="Languages or tools" />
            <TextField label={`Skills${position}`} value={group.text} onChangeText={(text) => update(group.id, { text })} multiline style={{ minHeight: 100 }} hint="Separate skills with commas." placeholder="React, TypeScript, PostgreSQL" />
            <OrderButtons
              name={group.category || `skill group ${index + 1}`}
              index={index}
              count={value.length}
              hasContent={Boolean(group.category.trim() || group.text.trim())}
              onMove={(direction) => onChange(moveItem(value, index, direction))}
              onRemove={() => onChange(value.filter((item) => item.id !== group.id))}
            />
          </Card>
        );
      })}
      {value.length < MAX_GROUPS ? <Button label="Add skill group" icon="plus" variant="secondary" onPress={() => onChange([...value, { id: makeId("skills"), category: "", text: "" }])} /> : null}
    </>
  );
}
