import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';

describe('AuthService', () => {
  const userId = '65f1a0d2f3c4b5a697887766';
  let users: {
    create: ReturnType<typeof vi.fn>;
    findByEmail: ReturnType<typeof vi.fn>;
  };
  let service: AuthService;

  beforeEach(() => {
    users = {
      create: vi.fn(),
      findByEmail: vi.fn(),
    };
    const jwt = { signAsync: vi.fn().mockResolvedValue('signed-token') };
    service = new AuthService(users as unknown as UsersService, jwt as never);
  });

  it('registers a normalized email and returns a JWT with a public profile', async () => {
    users.create.mockImplementation(async (email: string, passwordHash: string) => ({
      _id: { toString: () => userId },
      email,
      passwordHash,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    }));

    const response = await service.register({
      email: '  READER@example.com ',
      password: 'a-strong-password',
    });

    expect(users.create).toHaveBeenCalledWith(
      'reader@example.com',
      expect.stringMatching(/^scrypt\$/),
    );
    expect(response).toEqual({
      accessToken: 'signed-token',
      user: {
        id: userId,
        email: 'reader@example.com',
      },
    });
  });

  it('verifies registered passwords and rejects invalid credentials', async () => {
    let storedHash = '';
    const user = {
      _id: { toString: () => userId },
      email: 'reader@example.com',
      createdAt: new Date(),
    };
    users.create.mockImplementation(async (_email: string, passwordHash: string) => {
      storedHash = passwordHash;
      return { ...user, passwordHash };
    });
    users.findByEmail.mockImplementation(async () => ({ ...user, passwordHash: storedHash }));

    await service.register({ email: user.email, password: 'a-strong-password' });
    await expect(
      service.login({ email: user.email, password: 'a-strong-password' }),
    ).resolves.toMatchObject({ accessToken: 'signed-token' });
    await expect(
      service.login({ email: user.email, password: 'not-the-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('maps duplicate email constraints to a conflict', async () => {
    users.create.mockRejectedValue({ code: 11000 });

    await expect(
      service.register({ email: 'reader@example.com', password: 'a-strong-password' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
