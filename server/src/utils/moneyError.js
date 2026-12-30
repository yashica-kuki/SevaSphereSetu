export class MoneyError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 400;
  }
}
