import { Metaplex } from '@metaplex-foundation/js';
import { connection } from './connection';

export const metaplex = new Metaplex(connection);
