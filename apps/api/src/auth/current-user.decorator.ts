import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UserDocument } from '../database/schemas/user.schema.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UserDocument => {
    const request = context.switchToHttp().getRequest<Request & { user: UserDocument }>();
    return request.user;
  },
);
