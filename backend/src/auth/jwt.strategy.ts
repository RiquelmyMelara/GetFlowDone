import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Plan } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  email: string;
  plan: Plan;
}

/** Shape attached to `request.user` and surfaced by the `@CurrentUser()` decorator. */
export interface AuthenticatedUser {
  userId: string;
  email: string;
  plan: Plan;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    return { userId: payload.sub, email: payload.email, plan: payload.plan };
  }
}
