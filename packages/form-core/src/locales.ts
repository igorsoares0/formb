import type { Locale } from "./schema";

/** Respondent-facing strings. The app itself is English-only; forms speak their own language. */
export interface RespondentMessages {
  required: string;
  invalidEmail: string;
  invalidPhone: string;
  invalidUrl: string;
  invalidNumber: string;
  numberMin: (min: number) => string;
  numberMax: (max: number) => string;
  tooShort: (min: number) => string;
  tooLong: (max: number) => string;
  invalidChoice: string;
  selectAtLeast: (min: number) => string;
  selectAtMost: (max: number) => string;
  invalidDate: string;
  invalidRating: string;
  fileType: string;
  fileSize: (maxMb: number) => string;
  tooManyFiles: (max: number) => string;
  yes: string;
  no: string;
  /** Keyboard shortcut letters for yes/no. */
  yesKey: string;
  noKey: string;
  ok: string;
  submit: string;
  start: string;
  pressEnter: string;
  shiftEnterHint: string;
  questionOf: (current: number, total: number) => string;
  /** Eyebrow above a question in themes that spell it out ("Question 3 of 7"). */
  questionLabel: (current: number, total: number) => string;
  /** Button label in themes that say "Continue" instead of "OK". */
  continue: string;
  orPressEnter: string;
  /** Short "Next" button label (zine themes). */
  nextStep: string;
  previous: string;
  next: string;
  madeWith: string;
  report: string;
  typeHere: string;
  choose: string;
  chooseMany: (min?: number, max?: number) => string;
  search: string;
  noResults: string;
  uploadFile: string;
  addAnotherFile: string;
  removeFile: string;
  uploading: string;
  closedTitle: string;
  closedDefault: string;
  notFoundTitle: string;
  notFoundBody: string;
  thanksTitle: string;
  errorsSummary: (count: number) => string;
  goTo: string;
  submitFailed: string;
  retry: string;
  aboutMinutes: (minutes: number) => string;
}

const en: RespondentMessages = {
  required: "Please fill this in",
  invalidEmail: "Enter a valid email address, like name@example.com",
  invalidPhone: "Enter a phone number with country code, like +1 555 010 0199",
  invalidUrl: "Enter a link starting with http:// or https://",
  invalidNumber: "Enter a number",
  numberMin: (min) => `Enter a number of at least ${min}`,
  numberMax: (max) => `Enter a number no greater than ${max}`,
  tooShort: (min) => `Use at least ${min} characters`,
  tooLong: (max) => `Use at most ${max} characters`,
  invalidChoice: "Choose one of the options",
  selectAtLeast: (min) => `Choose at least ${min}`,
  selectAtMost: (max) => `Choose at most ${max}`,
  invalidDate: "Enter a valid date",
  invalidRating: "Choose a value from the scale",
  fileType: "This file type isn't accepted",
  fileSize: (maxMb) => `Files must be ${maxMb} MB or smaller`,
  tooManyFiles: (max) => `Upload at most ${max} files`,
  yes: "Yes",
  no: "No",
  yesKey: "Y",
  noKey: "N",
  ok: "OK",
  submit: "Submit",
  start: "Start",
  pressEnter: "press Enter ↵",
  shiftEnterHint: "Shift + Enter for a new line",
  questionOf: (current, total) => `${current} of ${total}`,
  questionLabel: (current, total) => `Question ${current} of ${total}`,
  continue: "Continue",
  orPressEnter: "or press Enter",
  nextStep: "Next",
  previous: "Previous question",
  next: "Next question",
  madeWith: "Made with Formline",
  report: "Report this form",
  typeHere: "Type your answer here…",
  choose: "Choose one",
  chooseMany: (min, max) =>
    min && max ? `Choose ${min} to ${max}` : min ? `Choose at least ${min}` : max ? `Choose up to ${max}` : "Choose as many as you like",
  search: "Search…",
  noResults: "No matches",
  uploadFile: "Choose a file or drag it here",
  addAnotherFile: "Add another",
  removeFile: "Remove",
  uploading: "Uploading…",
  closedTitle: "This form is closed",
  closedDefault: "It's no longer accepting responses.",
  notFoundTitle: "Form not found",
  notFoundBody: "The link may be mistyped, or the form was unpublished.",
  thanksTitle: "Thanks for your response",
  errorsSummary: (count) => (count === 1 ? "1 question needs an answer." : `${count} questions need an answer.`),
  goTo: "Go to",
  submitFailed: "We couldn't send your response. Check your connection and try again.",
  retry: "Try again",
  aboutMinutes: (minutes) => (minutes <= 1 ? "about 1 minute" : `about ${minutes} minutes`),
};

const pt: RespondentMessages = {
  required: "Preencha este campo",
  invalidEmail: "Digite um e-mail válido, como nome@exemplo.com",
  invalidPhone: "Digite um telefone com código do país, como +55 11 91234 5678",
  invalidUrl: "Digite um link começando com http:// ou https://",
  invalidNumber: "Digite um número",
  numberMin: (min) => `Digite um número a partir de ${min}`,
  numberMax: (max) => `Digite um número até ${max}`,
  tooShort: (min) => `Use pelo menos ${min} caracteres`,
  tooLong: (max) => `Use no máximo ${max} caracteres`,
  invalidChoice: "Escolha uma das opções",
  selectAtLeast: (min) => `Escolha pelo menos ${min}`,
  selectAtMost: (max) => `Escolha no máximo ${max}`,
  invalidDate: "Digite uma data válida",
  invalidRating: "Escolha um valor da escala",
  fileType: "Este tipo de arquivo não é aceito",
  fileSize: (maxMb) => `Os arquivos devem ter até ${maxMb} MB`,
  tooManyFiles: (max) => `Envie no máximo ${max} arquivos`,
  yes: "Sim",
  no: "Não",
  yesKey: "S",
  noKey: "N",
  ok: "OK",
  submit: "Enviar",
  start: "Começar",
  pressEnter: "pressione Enter ↵",
  shiftEnterHint: "Shift + Enter para nova linha",
  questionOf: (current, total) => `${current} de ${total}`,
  questionLabel: (current, total) => `Pergunta ${current} de ${total}`,
  continue: "Continuar",
  orPressEnter: "ou pressione Enter",
  nextStep: "Próxima",
  previous: "Pergunta anterior",
  next: "Próxima pergunta",
  madeWith: "Feito com Formline",
  report: "Denunciar este formulário",
  typeHere: "Digite sua resposta…",
  choose: "Escolha uma",
  chooseMany: (min, max) =>
    min && max ? `Escolha de ${min} a ${max}` : min ? `Escolha pelo menos ${min}` : max ? `Escolha até ${max}` : "Escolha quantas quiser",
  search: "Buscar…",
  noResults: "Nada encontrado",
  uploadFile: "Escolha um arquivo ou arraste aqui",
  addAnotherFile: "Adicionar outro",
  removeFile: "Remover",
  uploading: "Enviando…",
  closedTitle: "Este formulário está fechado",
  closedDefault: "Ele não está mais recebendo respostas.",
  notFoundTitle: "Formulário não encontrado",
  notFoundBody: "O link pode estar errado, ou o formulário foi despublicado.",
  thanksTitle: "Obrigado pela resposta",
  errorsSummary: (count) => (count === 1 ? "1 pergunta precisa de resposta." : `${count} perguntas precisam de resposta.`),
  goTo: "Ir para",
  submitFailed: "Não conseguimos enviar sua resposta. Verifique a conexão e tente de novo.",
  retry: "Tentar de novo",
  aboutMinutes: (minutes) => (minutes <= 1 ? "cerca de 1 minuto" : `cerca de ${minutes} minutos`),
};

const es: RespondentMessages = {
  required: "Completa este campo",
  invalidEmail: "Escribe un correo válido, como nombre@ejemplo.com",
  invalidPhone: "Escribe un teléfono con código de país, como +34 612 345 678",
  invalidUrl: "Escribe un enlace que empiece por http:// o https://",
  invalidNumber: "Escribe un número",
  numberMin: (min) => `Escribe un número desde ${min}`,
  numberMax: (max) => `Escribe un número hasta ${max}`,
  tooShort: (min) => `Usa al menos ${min} caracteres`,
  tooLong: (max) => `Usa como máximo ${max} caracteres`,
  invalidChoice: "Elige una de las opciones",
  selectAtLeast: (min) => `Elige al menos ${min}`,
  selectAtMost: (max) => `Elige como máximo ${max}`,
  invalidDate: "Escribe una fecha válida",
  invalidRating: "Elige un valor de la escala",
  fileType: "Este tipo de archivo no se acepta",
  fileSize: (maxMb) => `Los archivos deben pesar ${maxMb} MB o menos`,
  tooManyFiles: (max) => `Sube como máximo ${max} archivos`,
  yes: "Sí",
  no: "No",
  yesKey: "S",
  noKey: "N",
  ok: "OK",
  submit: "Enviar",
  start: "Empezar",
  pressEnter: "pulsa Enter ↵",
  shiftEnterHint: "Shift + Enter para nueva línea",
  questionOf: (current, total) => `${current} de ${total}`,
  questionLabel: (current, total) => `Pregunta ${current} de ${total}`,
  continue: "Continuar",
  orPressEnter: "o pulsa Enter",
  nextStep: "Siguiente",
  previous: "Pregunta anterior",
  next: "Siguiente pregunta",
  madeWith: "Hecho con Formline",
  report: "Denunciar este formulario",
  typeHere: "Escribe tu respuesta…",
  choose: "Elige una",
  chooseMany: (min, max) =>
    min && max ? `Elige de ${min} a ${max}` : min ? `Elige al menos ${min}` : max ? `Elige hasta ${max}` : "Elige las que quieras",
  search: "Buscar…",
  noResults: "Sin resultados",
  uploadFile: "Elige un archivo o arrástralo aquí",
  addAnotherFile: "Añadir otro",
  removeFile: "Quitar",
  uploading: "Subiendo…",
  closedTitle: "Este formulario está cerrado",
  closedDefault: "Ya no acepta respuestas.",
  notFoundTitle: "Formulario no encontrado",
  notFoundBody: "Puede que el enlace esté mal escrito o que el formulario se haya despublicado.",
  thanksTitle: "Gracias por tu respuesta",
  errorsSummary: (count) => (count === 1 ? "1 pregunta necesita respuesta." : `${count} preguntas necesitan respuesta.`),
  goTo: "Ir a",
  submitFailed: "No pudimos enviar tu respuesta. Revisa tu conexión e inténtalo de nuevo.",
  retry: "Reintentar",
  aboutMinutes: (minutes) => (minutes <= 1 ? "alrededor de 1 minuto" : `alrededor de ${minutes} minutos`),
};

const MESSAGES: Record<Locale, RespondentMessages> = { en, pt, es };

export function getMessages(locale: Locale): RespondentMessages {
  return MESSAGES[locale] ?? en;
}
