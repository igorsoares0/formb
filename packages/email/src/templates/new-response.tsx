/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Button, Text } from "@react-email/components";
import { AnswerList, type AnswerRow } from "./answers";
import { EmailLayout, button, heading, paragraph } from "./layout";

export function NewResponseEmail({ formTitle, rows, responsesUrl, settingsHint }: { formTitle: string; rows: AnswerRow[]; responsesUrl: string; settingsHint: string }) {
  return (
    <EmailLayout preview={`New response to ${formTitle}`} footer={settingsHint}>
      <Text style={heading}>New response</Text>
      <Text style={paragraph}>
        Someone just completed <strong>{formTitle}</strong>.
      </Text>
      <AnswerList rows={rows} />
      <Button href={responsesUrl} style={{ ...button, marginTop: 24 }}>
        Open responses
      </Button>
    </EmailLayout>
  );
}
