export { sendEmail, emailFrom, type SendEmailInput, type SendEmailResult } from "./send";
export { readOutbox, outboxDir, type OutboxMessage } from "./outbox";
export { MagicLinkEmail } from "./templates/magic-link";
export { NewResponseEmail } from "./templates/new-response";
export { ConfirmationEmail, CONFIRMATION_COPY } from "./templates/confirmation";
export type { AnswerRow } from "./templates/answers";
export { InviteEmail } from "./templates/invite";
