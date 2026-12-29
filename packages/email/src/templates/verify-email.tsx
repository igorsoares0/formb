/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Button, Text } from "@react-email/components";
import { EmailLayout, button, heading, paragraph } from "./layout";

export function VerifyEmail({ url }: { url: string }) {
  return (
    <EmailLayout preview="Confirm your email to finish creating your Formline account" footer="If you didn't create a Formline account, ignore this email: nobody can use the account until your address is confirmed.">
      <Text style={heading}>Confirm your email</Text>
      <Text style={paragraph}>Open the link and enter the password you chose, and your account is ready. The link expires in 24 hours.</Text>
      <Button href={url} style={button}>
        Confirm email
      </Button>
      <Text style={{ ...paragraph, color: "#6F6A60", fontSize: 13, marginTop: 20 }}>
        Or paste this link into your browser: {url}
      </Text>
    </EmailLayout>
  );
}

/** Sent when someone signs up with an address that already has an account. */
export function ExistingAccountEmail({ signInUrl, resetUrl }: { signInUrl: string; resetUrl: string }) {
  return (
    <EmailLayout preview="You already have a Formline account" footer="If this wasn't you, you can ignore this email. Nothing about your account changed.">
      <Text style={heading}>You already have an account</Text>
      <Text style={paragraph}>Someone, probably you, tried to create a Formline account with this email. There's already one, so sign in instead.</Text>
      <Button href={signInUrl} style={button}>
        Sign in
      </Button>
      <Text style={{ ...paragraph, color: "#6F6A60", fontSize: 13, marginTop: 20 }}>
        Forgot your password? Choose a new one: {resetUrl}
      </Text>
    </EmailLayout>
  );
}
