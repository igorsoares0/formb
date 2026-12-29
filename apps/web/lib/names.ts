/**
 * Workspace and account names appear in emails to people who don't know the sender. Finds web
 * addresses in them; a bare domain ("Booking.com") is a name people really use.
 */
export function containsLink(name: string): boolean {
  return /:\/\/|\bwww\.|[\p{L}\p{N}-]\.\p{L}{2,}\//iu.test(name);
}
