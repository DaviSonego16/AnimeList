import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import type { UserDocument } from '../database/schemas/user.schema.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import { CredentialsDto } from './dto/auth.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() credentials: CredentialsDto) {
    return this.auth.register(credentials);
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() credentials: CredentialsDto) {
    return this.auth.login(credentials);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: UserDocument) {
    return this.auth.getProfile(user);
  }
}
