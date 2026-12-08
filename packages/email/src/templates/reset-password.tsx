/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Button, Text } from "@react-email/components";
import { EmailLayout, button, heading, paragraph } from "./layout";

export function ResetPasswordEmail({ url }: { url: string }) {
  return (
    <EmailLayout preview="Reset your Formline password" footer="If you didn't ask to reset your password, you can ignore this email. Your password stays the same.">
      <Text style={heading}>Reset your password</Text>
      <Text style={paragraph}>Use the button below to choose a new password. The link works once and expires in 1 hour.</Text>
      <Button href={url} style={button}>
        Choose a new password
      </Button>
      <Text style={{ ...paragraph, color: "#6F6A60", fontSize: 13, marginTop: 20 }}>
        Or paste this link into your browser: {url}
      </Text>
    </EmailLayout>
  );
}
