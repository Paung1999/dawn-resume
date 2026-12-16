import { useState } from "react";
import { View } from "react-native";
import { entryHasContent, experienceEntryError, isPopulated, makeId, moveItem } from "@/lib/resume-edit";
import type { BuilderExperienceEntry } from "@/lib/types";
import { spacing } from "@/theme";
import { Button } from "../button";
import { TextField } from "../text-field";
import { AppText } from "../ui";
import { EntryCard, OrderButtons, ToggleRow } from "./shared";

const MAX_ENTRIES = 50;
const MAX_BULLETS = 30;

export function ExperienceEditor({ value, onChange }: { value: BuilderExperienceEntry[]; onChange: (value: BuilderExperienceEntry[]) => void }) {
  const [openId, setOpenId] = useState<string | null>(value.length === 1 ? value[0].id : null);
  const update = (id: string, patch: Partial<BuilderExperienceEntry>) => onChange(value.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));

  function add() {
    const id = makeId("experience");
    onChange([...value, { id, bullets: [""] }]);
    setOpenId(id);
  }

  return (
    <>
      {value.map((entry, index) => {
        const bullets = entry.bullets ?? [];
        const setBullets = (next: string[]) => update(entry.id, { bullets: next });
        return (
          <EntryCard
            key={entry.id}
            title={entry.title || entry.employer || "New experience"}
            subtitle={entry.title ? entry.employer : undefined}
            warning={experienceEntryError(entry)}
            open={openId === entry.id}
            onToggle={() => setOpenId((current) => current === entry.id ? null : entry.id)}
            buttons={(
              <OrderButtons
                name={entry.title || `experience ${index + 1}`}
                caption="This whole entry"
                index={index}
                count={value.length}
                hasContent={entryHasContent(entry)}
                onMove={(direction) => onChange(moveItem(value, index, direction))}
                onRemove={() => onChange(value.filter((item) => item.id !== entry.id))}
              />
            )}
          >
            <TextField label="Job title" value={entry.title ?? ""} onChangeText={(title) => update(entry.id, { title })} maxLength={180} placeholder="Product engineer" />
            <TextField label="Employer" value={entry.employer ?? ""} onChangeText={(employer) => update(entry.id, { employer })} maxLength={180} placeholder="Company name" />
            <TextField label="Location" value={entry.location ?? ""} onChangeText={(location) => update(entry.id, { location })} maxLength={160} placeholder="City or remote" />
            <TextField label="Employment type" value={entry.employmentType ?? ""} onChangeText={(employmentType) => update(entry.id, { employmentType })} maxLength={80} placeholder="Full-time" />
            <TextField label="Start date" value={entry.startDate ?? ""} onChangeText={(startDate) => update(entry.id, { startDate })} maxLength={40} placeholder="Jan 2022" />
            <ToggleRow label="I currently work here" value={entry.current ?? false} onChange={(current) => update(entry.id, { current })} />
            {entry.current ? null : <TextField label="End date" value={entry.endDate ?? ""} onChangeText={(endDate) => update(entry.id, { endDate })} maxLength={40} placeholder="May 2024" />}

            <AppText variant="subheading" header>Achievement bullets</AppText>
            <AppText variant="small">One contribution per bullet, strongest first. Only include what you can support.</AppText>
            {bullets.map((bullet, position) => (
              <View key={position} style={{ gap: spacing.xs }}>
                <TextField
                  label={`Bullet ${position + 1}`}
                  value={bullet}
                  onChangeText={(text) => setBullets(bullets.map((item, at) => at === position ? text : item))}
                  maxLength={1200}
                  multiline
                  style={{ minHeight: 88 }}
                  placeholder="Improved a process by..."
                />
                <OrderButtons
                  name={`bullet ${position + 1}`}
                  index={position}
                  count={bullets.length}
                  hasContent={isPopulated(bullet)}
                  onMove={(direction) => setBullets(moveItem(bullets, position, direction))}
                  onRemove={() => setBullets(bullets.filter((_, at) => at !== position))}
                />
              </View>
            ))}
            {bullets.length < MAX_BULLETS ? <Button label="Add bullet" icon="plus" size="sm" variant="secondary" onPress={() => setBullets([...bullets, ""])} /> : null}
          </EntryCard>
        );
      })}
      {value.length < MAX_ENTRIES ? <Button label="Add experience" icon="plus" variant="secondary" onPress={add} /> : null}
    </>
  );
}
