import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, scrypt as callbackScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { UserDocument } from '../database/schemas/user.schema.js';
import { UsersService } from '../users/users.service.js';
import { CredentialsDto } from './dto/auth.dto.js';

const scrypt = promisify(callbackScrypt);
const keyLength = 64;
const dummyHash =
  'scrypt$9f3f0811294a867dd2f060ed92fa4ecb$497868be664a0531581e436f83ae46d30d42a22f2de54257e70355c7e21c33e6848884b139115d82afac2ff30b5ae6a2394cbb43d89c8227b52d642b718ba91';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async register(credentials: CredentialsDto) {
    const email = credentials.email.trim().toLowerCase();
    const passwordHash = await this.hashPassword(credentials.password);
    let user: UserDocument;
    try {
      user = await this.users.create(email, passwordHash);
    } catch (error) {
      if (this.isDuplicateKey(error)) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }

    return this.createAuthResponse(user);
  }

  async login(credentials: CredentialsDto) {
    const user = await this.users.findByEmail(credentials.email.trim().toLowerCase());
    const valid = await this.verifyPassword(credentials.password, user?.passwordHash);
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.createAuthResponse(user);
  }

  getProfile(user: UserDocument) {
    return {
      id: user._id.toString(),
      email: user.email,
    };
  }

  private async createAuthResponse(user: UserDocument) {
    return {
      accessToken: await this.jwt.signAsync({ sub: user._id.toString() }),
      user: this.getProfile(user),
    };
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer;
    return `scrypt$${salt}$${derivedKey.toString('hex')}`;
  }

  private async verifyPassword(password: string, encodedHash?: string): Promise<boolean> {
    const [algorithm, salt, key] = (encodedHash ?? dummyHash).split('$');
    if (algorithm !== 'scrypt' || !salt || !key) return false;
    const expected = Buffer.from(key, 'hex');
    const actual = (await scrypt(password, salt, expected.length)) as Buffer;
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  private isDuplicateKey(error: unknown): error is { code: number } {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}
