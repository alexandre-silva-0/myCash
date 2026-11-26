import amqp from 'amqplib';
import type { ConfirmChannel, ConsumeMessage } from 'amqplib';

import type { EventName, EventPayloads } from './events.js';
import type { Logger } from './logger.js';

export const EVENTS_EXCHANGE = 'mycash.events';
const DEAD_LETTER_EXCHANGE = 'mycash.events.dlx';
const RETRY_DELAY_MS = 5000;

type Connection = Awaited<ReturnType<typeof amqp.connect>>;

interface Subscription {
  queue: string;
  event: EventName;
  handler: (payload: never) => Promise<void>;
}

/**
 * Conexão com o RabbitMQ que reconecta sozinha.
 * Publicação: exchange topic `mycash.events`, routing key = nome do evento.
 * Consumo: fila durável por serviço; mensagens que falham vão para `<fila>.dlq`.
 */
export class EventBus {
  private connection?: Connection;
  private channel?: ConfirmChannel;
  private subscriptions: Subscription[] = [];
  private stopped = false;

  constructor(
    private readonly url: string,
    private readonly log: Logger,
  ) {}

  get connected(): boolean {
    return this.channel !== undefined;
  }

  /** Inicia a conexão em segundo plano, tentando de novo até conseguir. */
  start(): void {
    void this.connectLoop();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    await this.connection?.close().catch(() => undefined);
  }

  /** Resolve só depois que o RabbitMQ confirma o recebimento (publisher confirms). */
  async publish<E extends EventName>(event: E, payload: EventPayloads[E]): Promise<void> {
    const channel = this.channel;
    if (!channel) throw new Error('RabbitMQ indisponível');
    await new Promise<void>((resolve, reject) => {
      channel.publish(
        EVENTS_EXCHANGE,
        event,
        Buffer.from(JSON.stringify(payload)),
        { persistent: true, contentType: 'application/json' },
        (err) => (err ? reject(err) : resolve()),
      );
    });
  }

  async subscribe<E extends EventName>(
    queue: string,
    event: E,
    handler: (payload: EventPayloads[E]) => Promise<void>,
  ): Promise<void> {
    const sub: Subscription = { queue, event, handler: handler as Subscription['handler'] };
    this.subscriptions.push(sub);
    if (this.channel) await this.setupConsumer(this.channel, sub);
  }

  private async connectLoop(): Promise<void> {
    while (!this.stopped && !this.channel) {
      try {
        const connection = await amqp.connect(this.url);
        const channel = await connection.createConfirmChannel();
        await channel.assertExchange(EVENTS_EXCHANGE, 'topic', { durable: true });
        await channel.assertExchange(DEAD_LETTER_EXCHANGE, 'topic', { durable: true });
        await channel.prefetch(10);

        connection.on('error', (err) => this.log.warn('RabbitMQ erro:', err.message));
        connection.on('close', () => {
          this.channel = undefined;
          this.connection = undefined;
          if (!this.stopped) {
            this.log.warn('Conexão com RabbitMQ perdida; reconectando...');
            setTimeout(() => void this.connectLoop(), RETRY_DELAY_MS);
          }
        });

        this.connection = connection;
        this.channel = channel;
        for (const sub of this.subscriptions) await this.setupConsumer(channel, sub);
        this.log.info('RabbitMQ conectado');
      } catch (err) {
        const e = err as NodeJS.ErrnoException;
        this.log.warn(`RabbitMQ indisponível (${e.code ?? e.message}); nova tentativa em 5s`);
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      }
    }
  }

  private async setupConsumer(channel: ConfirmChannel, sub: Subscription): Promise<void> {
    const dlq = `${sub.queue}.dlq`;
    await channel.assertQueue(dlq, { durable: true });
    await channel.bindQueue(dlq, DEAD_LETTER_EXCHANGE, sub.event);
    await channel.assertQueue(sub.queue, {
      durable: true,
      deadLetterExchange: DEAD_LETTER_EXCHANGE,
    });
    await channel.bindQueue(sub.queue, EVENTS_EXCHANGE, sub.event);

    await channel.consume(sub.queue, async (msg: ConsumeMessage | null) => {
      if (!msg) return;
      try {
        await sub.handler(JSON.parse(msg.content.toString()) as never);
        channel.ack(msg);
      } catch (err) {
        this.log.error(`Falha ao processar ${sub.event} em ${sub.queue}; enviado para ${dlq}`, err);
        channel.nack(msg, false, false);
      }
    });
  }
}
