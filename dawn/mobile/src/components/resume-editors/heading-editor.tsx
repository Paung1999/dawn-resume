import { View } from "react-native";
import { emailError, linkError, phoneError } from "@/lib/resume-edit";
import type { BuilderContact } from "@/lib/types";
import { spacing } from "@/theme";
import { Button } from "../button";
import { TextField } from "../text-field";
import { AppText, Card, Notice } from "../ui";
import { IconButton } from "./shared";

const MAX_LINKS = 10;

export function HeadingEditor({ value, onChange }: { value: BuilderContact; onChange: (value: BuilderContact) => void }) {
  const set = (field: "name" | "headline" | "country" | "city" | "postcode" | "phone" | "email") => (text: string) => onChange({ ...value, [field]: text });
  const links = value.links ?? [];
  const setLink = (index: number, patch: Partial<{ label: string; url: string }>) =>
    onChange({ ...value, links: links.map((link, position) => position === index ? { ...link, ...patch } : link) });
  const emailProblem = emailError(value.email);
  const phoneProblem = phoneError(value.phone);

  return (
    <>
      <Card>
        <TextField label="Full name" value={value.name} onChangeText={set("name")} maxLength={160} autoComplete="name" placeholder="Your full name" />
        <TextField label="Professional headline" value={value.headline ?? ""} onChangeText={set("headline")} maxLength={180} placeholder="Product designer" />
        <TextField label="Email address" value={value.email ?? ""} onChangeText={set("email")} maxLength={320} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
        {emailProblem ? <Notice tone="danger">{emailProblem}</Notice> : null}
        <TextField label="Phone" value={value.phone ?? ""} onChangeText={set("phone")} maxLength={60} keyboardType="phone-pad" autoComplete="tel" placeholder="+1 555 0100" />
        {phoneProblem ? <Notice tone="danger">{phoneProblem}</Notice> : null}
        <TextField label="Country or region" value={value.country ?? value.location ?? ""} onChangeText={set("country")} maxLength={100} autoComplete="country" />
        <TextField label="City" value={value.city ?? ""} onChangeText={set("city")} maxLength={100} />
        <TextField label="Postcode (optional)" value={value.postcode ?? ""} onChangeText={set("postcode")} maxLength={30} autoComplete="postal-code" />
      </Card>

      <Card>
        <AppText variant="heading" header>Links</AppText>
        <AppText variant="small">Optional: a portfolio, LinkedIn profile, or another professional link.</AppText>
        {links.map((link, index) => {
          const problem = linkError(link);
          return (
            <View key={index} style={{ gap: spacing.md }}>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <TextField label={`Link ${index + 1} label`} value={link.label} onChangeText={(label) => setLink(index, { label })} maxLength={80} placeholder="LinkedIn" />
                </View>
                <IconButton icon="trash-2" tone="danger" label={`Remove link ${index + 1}`} onPress={() => onChange({ ...value, links: links.filter((_, position) => position !== index) })} />
              </View>
              <TextField label={`Link ${index + 1} URL`} value={link.url} onChangeText={(url) => setLink(index, { url })} maxLength={500} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://linkedin.com/in/you" />
              {problem && (link.label || link.url) ? <Notice tone="danger">{problem}</Notice> : null}
            </View>
          );
        })}
        {links.length < MAX_LINKS ? <Button label="Add link" icon="plus" size="sm" variant="secondary" onPress={() => onChange({ ...value, links: [...links, { label: "", url: "" }] })} /> : null}
      </Card>
    </>
  );
}
