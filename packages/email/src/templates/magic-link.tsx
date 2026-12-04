/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Button, Text } from "@react-email/components";
import { EmailLayout, button, heading, paragraph } from "./layout";

export function MagicLinkEmail({ url }: { url: string }) {
  return (
    <EmailLayout preview="Your Formline sign-in link" footer="If you didn't ask to sign in, you can ignore this email.">
      <Text style={heading}>Sign in to Formline</Text>
      <Text style={paragraph}>Use the button below to sign in. The link works once and expires in 15 minutes.</Text>
      <Button href={url} style={button}>
        Sign in
      </Button>
      <Text style={{ ...paragraph, color: "#6F6A60", fontSize: 13, marginTop: 20 }}>
        Or paste this link into your browser: {url}
      </Text>
    </EmailLayout>
  );
}
