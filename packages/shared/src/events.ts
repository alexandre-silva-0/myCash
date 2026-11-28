/** Contrato dos eventos trocados entre serviços via RabbitMQ. */
export interface EventPayloads {
  /** language: idioma do app no cadastro (opcional; padrão português). */
  'user.registered': { userId: string; name: string; email: string; language?: string; occurredAt: string };
  'user.deleted': { userId: string; occurredAt: string };
}

export type EventName = keyof EventPayloads;
