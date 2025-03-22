import { Injectable } from '@nestjs/common';
import { UserRepository } from './user.repository';
import { WrapperConnection } from 'src/utils/WrapperConnection';
import { RaffleVerifiedRepository } from 'src/raffle-verified/raffle-verified.repository';
import axios from 'axios';
import { RaffleRepository } from 'src/raffle/raffle.repository';
import { RaffleEntryRepository } from 'src/raffle-entry/raffle-entry.repository';

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly raffleRepository: RaffleRepository,
    private readonly raffleEntryRepository: RaffleEntryRepository,
    private readonly raffleVerifiedRepository: RaffleVerifiedRepository,
  ) {}

  async getAll() {
    const user = await this.userRepository.getAll();
    return user;
  }

  async getAssetsByOwner(owner: string) {
    const projects = await this.raffleVerifiedRepository.getAll({
      select: {
        project: true,
        candyId: true,
        type: true,
      },
    });

    const cmIds = projects.map((project) => project.candyId);

    let allItems: any[] = [];
    let currentPage = 1;
    const limit = 100;
    while (true) {
      try {
        const response = await axios.post(
          `https://mainnet.helius-rpc.com/?api-key=90613f30-b108-43b6-a7df-7cfb47118557`,
          {
            jsonrpc: '2.0',
            id: '',
            method: 'getAssetsByOwner',
            params: {
              ownerAddress: owner,
              page: currentPage,
              limit: limit,
              options: {
                showUnverifiedCollections: false,
                showCollectionMetadata: false,
                showGrandTotal: false,
                showFungible: false,
                showNativeBalance: false,
                showInscription: false,
                showZeroBalance: false,
              },
            },
          },
        );

        const { items, total } = response.data.result;

        const grouping = items.filter((item) => {
          return (
            cmIds.includes(item.grouping[0]?.group_value) ||
            item.content.metadata.name.includes('Frens Factory') ||
            item.content.metadata.name.includes('FRENS Benksy')
          );
        });

        allItems = [...allItems, ...grouping];

        if (allItems.length >= total) {
          break;
        }

        currentPage++;
      } catch (error) {
        console.error(error);
        throw error;
      }
    }

    return allItems.map((item) => {
      return {
        tokenAddress: item.id,
        name: item.content.metadata.name,
        image: item.content.links.image,
        traits: item.content.metadata.attributes,
        compressed: item.compression.compressed,
        type:
          projects.find((cm) => cm.candyId === item.grouping[0]?.group_value)
            ?.type ||
          projects.find((project) => project.project === 'Frens Factory').type,
        candyId:
          projects.find((cm) => cm.candyId === item.grouping[0]?.group_value)
            ?.candyId ||
          projects.find((project) => project.project === 'Frens Factory')
            .candyId,
      };
    });

    // if (project.type === 'Metaplex Core NFT') {
    //   let allItems: any[] = [];
    //   let currentPage = 1;
    //   const limit = 100;
    //   while (true) {
    //     try {
    //       const response = await axios.post(
    //         `https://mainnet.helius-rpc.com/?api-key=90613f30-b108-43b6-a7df-7cfb47118557`,
    //         {
    //           jsonrpc: '2.0',
    //           id: '',
    //           method: 'getAssetsByOwner',
    //           params: {
    //             ownerAddress: owner,
    //             page: currentPage,
    //             limit: limit,
    //             options: {
    //               showUnverifiedCollections: false,
    //               showCollectionMetadata: false,
    //               showGrandTotal: false,
    //               showFungible: false,
    //               showNativeBalance: false,
    //               showInscription: false,
    //               showZeroBalance: false,
    //             },
    //           },
    //         },
    //       );

    //       const { items, total } = response.data.result;

    //       const grouping = items.filter(
    //         (item) => item.grouping[0]?.group_value === candyId,
    //       );

    //       allItems = [...allItems, ...grouping];

    //       if (allItems.length >= total) {
    //         break;
    //       }

    //       currentPage++;
    //     } catch (error) {
    //       console.error(error);
    //       throw error;
    //     }
    //   }

    //   return allItems.map((item) => {
    //     return {
    //       tokenAddress: item.id,
    //       name: item.content.metadata.name,
    //       image: item.content.links.image,
    //       traits: item.content.metadata.attributes,
    //       compressed: false,
    //     };
    //   });
    // }

    // const { items } = await connectionWrapped.getAssetsByOwner({
    //   ownerAddress: owner,
    //   compressed: project.type === 'Compressed NFT' ? true : false,
    //   creatorAddress: project.candyId,
    // });

    // if (!items.length) return [];

    // const formattedItems = items.map((item) => {
    //   return {
    //     tokenAddress: item.id,
    //     name: item.content.metadata.name,
    //     image: item.content.links.image,
    //     traits: item.content.metadata.attributes,
    //     type: project.type,
    //   };
    // });

    // return formattedItems;
  }

  async profile(wallet: string) {
    const reafflesCreated = await this.raffleRepository.getAll({
      where: {
        creator: wallet,
      },
    });

    const user = await this.userRepository.get({
      where: {
        wallet,
      },
    });

    const rafflesPurchased = await this.raffleEntryRepository.aggregate({
      pipeline: [
        {
          $match: { wallet },
        },
        {
          $lookup: {
            from: 'Raffle',
            localField: 'raffleId',
            foreignField: '_id',
            as: 'raffleDetails',
          },
        },
        {
          $unwind: '$raffleDetails',
        },
        {
          $group: {
            _id: '$raffleId',
            wallet: { $first: '$wallet' },
            purchasedTickets: { $sum: '$purchasedTickets' },
            raffleDetails: { $first: '$raffleDetails' },
          },
        },
        {
          $project: {
            _id: 0,
            wallet: 1,
            purchasedTickets: 1,
            id: { $toString: '$raffleId' },
            name: '$raffleDetails.name',
            image: '$raffleDetails.image',
            collectionName: '$raffleDetails.collectionName',
            price: '$raffleDetails.price',
            tokenName: '$raffleDetails.tokenName',
            maxTicketsSold: '$raffleDetails.maxTicketsSold',
            ticketsSold: '$raffleDetails.ticketsSold',
            likes: '$raffleDetails.likes',
            winner: '$raffleDetails.winner',
            startTime: {
              $dateToString: {
                format: '%Y-%m-%dT%H:%M:%S.%LZ',
                date: '$raffleDetails.startTime',
              },
            },
            endTime: {
              $dateToString: {
                format: '%Y-%m-%dT%H:%M:%S.%LZ',
                date: '$raffleDetails.endTime',
              },
            },
          },
        },
      ],
    });

    const favouriteRaffles = await this.raffleRepository.getAll({
      where: {
        likes: {
          has: wallet,
        },
      },
    });

    return {
      reafflesCreated,
      rafflesPurchased,
      favouriteRaffles,
      user,
    };
  }
}
