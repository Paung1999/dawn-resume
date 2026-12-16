import { plural } from "@/lib/format";
import { TextField } from "../text-field";
import { Card } from "../ui";

export function SummaryEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <Card>
      <TextField
        label="Professional summary"
        value={value}
        onChangeText={onChange}
        maxLength={3000}
        multiline
        style={{ minHeight: 220 }}
        hint={`${plural(words, "word")}. Two to four sentences about your experience and what you want next.`}
        placeholder="Accountant with five years of month-end close and reporting experience..."
      />
    </Card>
  );
}
