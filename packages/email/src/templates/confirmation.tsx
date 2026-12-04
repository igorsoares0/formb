/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Text } from "@react-email/components";
import { AnswerList, type AnswerRow } from "./answers";
import { EmailLayout, heading, paragraph } from "./layout";

export interface ConfirmationCopy {
  heading: string;
  intro: (formTitle: string) => string;
  footer: string;
}

/** Respondent-facing, so it speaks the form's language. */
export const CONFIRMATION_COPY: Record<"en" | "pt" | "es", ConfirmationCopy> = {
  en: { heading: "Thanks for your response", intro: (t) => `Here is a copy of your answers to “${t}”.`, footer: "You received this because you filled in a form made with Formline. Reply to reach the form owner." },
  pt: { heading: "Obrigado pela resposta", intro: (t) => `Aqui está uma cópia das suas respostas para “${t}”.`, footer: "Você recebeu este e-mail porque respondeu a um formulário feito com o Formline. Responda para falar com quem criou o formulário." },
  es: { heading: "Gracias por tu respuesta", intro: (t) => `Aquí tienes una copia de tus respuestas a “${t}”.`, footer: "Recibes este correo porque respondiste un formulario hecho con Formline. Responde para contactar a quien lo creó." },
};

export function ConfirmationEmail({ formTitle, rows, locale }: { formTitle: string; rows: AnswerRow[]; locale: "en" | "pt" | "es" }) {
  const copy = CONFIRMATION_COPY[locale] ?? CONFIRMATION_COPY.en;
  return (
    <EmailLayout preview={copy.intro(formTitle)} footer={copy.footer}>
      <Text style={heading}>{copy.heading}</Text>
      <Text style={paragraph}>{copy.intro(formTitle)}</Text>
      <AnswerList rows={rows} />
    </EmailLayout>
  );
}
