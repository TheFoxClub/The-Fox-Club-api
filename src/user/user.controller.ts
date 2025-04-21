import { Controller, Get, Param } from '@nestjs/common';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('assets/:owner')
  getAssetsByOwner(@Param('owner') owner: string ) {
    return this.userService.getAssetsByOwner(owner);
  }

  @Get('profile/:owner')
  profile(@Param('owner') owner: string) {
    return this.userService.profile(owner)
  }

  @Get('profile-auction/:owner')
  profileAuction(@Param('owner') owner: string) {
    return this.userService.profileAuction(owner)
  }
}
