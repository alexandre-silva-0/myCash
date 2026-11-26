/** Contrato dos eventos trocados entre serviços via RabbitMQ. */
export interface EventPayloads {
  'user.registered': { userId: string; name: string; email: string; occurredAt: string };
  'user.deleted': { userId: string; occurredAt: string };
}

export type EventName = keyof EventPayloads;
