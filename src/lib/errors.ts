/** Message that is safe to show to the user. */
export class UserError extends Error {}
export class Forbidden extends UserError {
  constructor(message = "You do not have permission to do that.") { super(message); }
}
