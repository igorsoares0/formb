/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Section, Text } from "@react-email/components";

export interface AnswerRow {
  question: string;
  answer: string;
}

/** Question and answer list; answers are plain text from the respondent (React escapes them). */
export function AnswerList({ rows }: { rows: AnswerRow[] }) {
  return (
    <Section style={{ borderTop: "1px solid #E5E3DD" }}>
      {rows.map((row, i) => (
        <Section key={i} style={{ borderBottom: "1px solid #E5E3DD", padding: "10px 0" }}>
          <Text style={{ color: "#6F6A60", fontSize: 12.5, lineHeight: "18px", margin: 0 }}>{row.question}</Text>
          <Text style={{ fontSize: 15, lineHeight: "22px", margin: "2px 0 0", whiteSpace: "pre-line" }}>{row.answer || "—"}</Text>
        </Section>
      ))}
    </Section>
  );
}
