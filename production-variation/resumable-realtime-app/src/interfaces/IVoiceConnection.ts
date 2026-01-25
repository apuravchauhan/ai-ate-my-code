export interface IVoiceConnection {
  connect(): Promise<void>;
  send(message: string): void;
  disconnect(): void;
  isConnected(): boolean;
}
