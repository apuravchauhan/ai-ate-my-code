export interface IWSCallbackHandler {
  onConnect(): void;
  onMessage(message: string): void;
  onDisconnect(): void;
  onError(error: Error): void;
  send(message: string): void;
}
