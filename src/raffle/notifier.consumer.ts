import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { RaffleRepository } from './raffle.repository';
import { NOTIFIER_QUEUE } from 'src/constants';
import { Client, EmbedBuilder, TextChannel } from 'discord.js';
import { format } from 'date-fns';

@Processor(NOTIFIER_QUEUE)
export class NotifierConsumer extends WorkerHost {
  private readonly logger = new Logger(NotifierConsumer.name);

  constructor(
    private raffleRepository: RaffleRepository,
    private readonly client: Client,
  ) {
    super();
  }

  async process(job: Job<unknown | any>, done: any) {
    this.logger.log(`Notifier message: ${job.id}`);
    const { raffleId, messageType } = job.data;
    const raffle = await this.raffleRepository.get({
      where: {
        id: raffleId,
      },
    });

    const channel = await this.client.channels.fetch(
      process.env.DISCORD_CHANNEL_ID,
    );

    if (!channel || !(channel instanceof TextChannel)) {
      throw new Error('Channel not found or is not a text channel');
    }

    const formattedEndTime = format(new Date(raffle.endTime), 'PPpp');

    let embedMsg;

    if (messageType === '1-day-reminder') {
      embedMsg = new EmbedBuilder()
        .setTitle('Raffle ending soon!')
        .setURL(`https://raffles.frenslabs.io/raffles/${raffle.id}`)
        .setDescription(`Only 1 day left to join the raffle "${raffle.name}"!`)
        .setImage(raffle.image)
        .setFields([
          { name: 'Name', value: `${raffle.name}` },
          { name: 'Price', value: `${raffle.price} ${raffle.tokenName}` },
          { name: 'Ends At', value: formattedEndTime },
        ]);
    } else if (messageType === '1-hour-reminder') {
      embedMsg = new EmbedBuilder()
        .setTitle('Final Call: Raffle ending soon!')
        .setURL(`https://raffles.frenslabs.io/raffles/${raffle.id}`)
        .setDescription(`Only 1 hour left to join the raffle "${raffle.name}"!`)
        .setImage(raffle.image)
        .setFields([
          { name: 'Name', value: `${raffle.name}` },
          { name: 'Price', value: `${raffle.price} ${raffle.tokenName}` },
          { name: 'Ends At', value: formattedEndTime },
        ]);
    }

    if (embedMsg) {
      await channel.send({
        content: '<@&1305812467003293776>',
        embeds: [embedMsg],
      });
    }

    done();
  }
}
