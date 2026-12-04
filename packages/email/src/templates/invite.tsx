/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Button, Text } from "@react-email/components";
import { EmailLayout, button, heading, paragraph } from "./layout";

export function InviteEmail({ workspaceName, inviterName, url }: { workspaceName: string; inviterName: string; url: string }) {
  return (
    <EmailLayout preview={`${inviterName} invited you to ${workspaceName} on Formline`} footer="The invite expires in 7 days. If you weren't expecting it, you can ignore this email.">
      <Text style={heading}>Join {workspaceName}</Text>
      <Text style={paragraph}>
        {inviterName} invited you to create, edit and publish forms and read responses in the {workspaceName} workspace on Formline.
      </Text>
      <Button href={url} style={button}>
        Accept invite
      </Button>
      <Text style={{ ...paragraph, color: "#6F6A60", fontSize: 13, marginTop: 20 }}>Or paste this link into your browser: {url}</Text>
    </EmailLayout>
  );
}
