/** @jsxRuntime automatic */
/** @jsxImportSource react */
import type { ReactNode } from "react";
import { Body, Container, Head, Hr, Html, Preview, Section, Text } from "@react-email/components";

/** Shared email frame, in the app's palette (paper, ink, green). */
export function EmailLayout({ preview, children, footer }: { preview: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: "#FAF9F6", color: "#1C1B19", fontFamily: "Helvetica, Arial, sans-serif", margin: 0, padding: "24px 0" }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", backgroundColor: "#FFFFFF", border: "1px solid #E5E3DD", borderRadius: 10, padding: "32px 32px 24px" }}>
          <Text style={{ fontFamily: "Georgia, serif", fontSize: 20, margin: "0 0 24px" }}>Formline</Text>
          {children}
          <Hr style={{ borderColor: "#E5E3DD", margin: "28px 0 16px" }} />
          <Section>
            <Text style={{ color: "#6F6A60", fontSize: 12, lineHeight: "18px", margin: 0 }}>{footer ?? "Sent by Formline."}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export const heading = { fontFamily: "Georgia, serif", fontSize: 26, lineHeight: "32px", fontWeight: 400, margin: "0 0 12px" } as const;
export const paragraph = { fontSize: 15, lineHeight: "22px", margin: "0 0 16px" } as const;
export const button = {
  backgroundColor: "#1C1B19",
  color: "#FAF9F6",
  borderRadius: 6,
  padding: "11px 18px",
  fontSize: 14,
  fontWeight: 600,
  textDecoration: "none",
  display: "inline-block",
} as const;
