import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, VerifyCallback } from 'passport-google-oauth20';

export interface GoogleProfilePayload {
  googleId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    const port = configService.get<string>('API_PORT', '3001');
    const clientID =
      configService.get<string>('GOOGLE_CLIENT_ID') ||
      'google-oauth-not-configured';
    const clientSecret =
      configService.get<string>('GOOGLE_CLIENT_SECRET') ||
      'google-oauth-not-configured';
    const callbackURL =
      configService.get<string>('GOOGLE_CALLBACK_URL') ||
      `http://localhost:${port}/api/auth/google/callback`;

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['email', 'profile'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    const email = profile.emails?.[0]?.value?.toLowerCase().trim();
    if (!email) {
      return done(new Error('Google account does not expose an email address'), undefined);
    }

    const fullName =
      profile.displayName?.trim() ||
      [profile.name?.givenName, profile.name?.familyName]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      email.split('@')[0];

    const avatarUrl = profile.photos?.[0]?.value || null;

    const payload: GoogleProfilePayload = {
      googleId: profile.id,
      email,
      fullName,
      avatarUrl,
    };

    done(null, payload);
  }
}
