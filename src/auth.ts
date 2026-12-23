import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import connectToDatabase from './lib/db';
import User from './models/User';
import bcrypt from 'bcryptjs';
import { normalizePhoneNumber } from './lib/utils';
import { getGoogleAuthCredentials } from './lib/googleAuthConfig';

import authConfig from './auth.config';

export const { handlers, signIn, signOut, auth } = NextAuth(async () => {
  const googleCreds = await getGoogleAuthCredentials();

  return {
  ...authConfig,
  providers: [
    ...authConfig.providers,
    ...(googleCreds.enabled
      ? [
          GoogleProvider({
            clientId: googleCreds.clientId,
            clientSecret: googleCreds.clientSecret,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const inputIdentifier = (credentials?.email as string || '').trim();
        if (!inputIdentifier) {
          throw new Error('Please provide email or phone number.');
        }

        const isEmail = inputIdentifier.includes('@');
        const query = isEmail 
          ? { email: inputIdentifier.toLowerCase() } 
          : { phone: normalizePhoneNumber(inputIdentifier) };

        await connectToDatabase();
        let user = await User.findOne(query).select('+password');

        // Auto Super Admin rule: imranshuvo101@gmail.com is always registered/configured as super_admin
        if (isEmail && inputIdentifier.toLowerCase() === 'imranshuvo101@gmail.com') {
          if (!user) {
            user = await User.create({
              name: 'Md Imran Hossen',
              email: 'imranshuvo101@gmail.com',
              role: 'super_admin',
              isSubscriptionActive: true,
            });
          } else if (user.role !== 'super_admin') {
            user.role = 'super_admin';
            await user.save();
          }
        }

        if (!user) {
          return null;
        }

        if (user.password) {
          if (!credentials?.password) {
            return null;
          }
          const isPasswordValid = await bcrypt.compare(credentials.password as string, user.password);
          if (!isPasswordValid) {
            return null;
          }
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          phone: user.phone,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger, session }) {
      // 1. First, apply base logic from authConfig
      if (user) {
        token.id = user.id;
        token.role = (user as any).role ?? 'user';
        token.image = user.image || token.picture;
      }

      // 2. Add DB-specific logic
      if (user && user.id) {
        try {
          await connectToDatabase();
          const mongoose = (await import('mongoose')).default;
          
          if (user.id && mongoose.Types.ObjectId.isValid(user.id)) {
            const dbUser = await User.findById(user.id);
            if (dbUser) {
              token.id = dbUser._id.toString();
              token.role = dbUser.role ?? 'user';
              token.phone = dbUser.phone;
              token.image = dbUser.image || user.image || token.picture;
            }
          }
        } catch (error) {
          console.error("JWT DB Enhancement Error:", error);
        }
      }

      if (trigger === 'update') {
        if (session?.name !== undefined) token.name = session.name;
        if (session?.image !== undefined) token.image = session.image;
      }
      
      if (token.email === 'imranshuvo101@gmail.com') {
        token.role = 'super_admin';
      }
      
      return token;
    },
    async signIn({ user, account }) {
      if (account?.provider === 'google') {
        if (!user.email) return false;
        
        try {
          await connectToDatabase();
          const savedUser = await User.findOneAndUpdate(
            { email: user.email.toLowerCase() },
            { 
              $set: {
                name: user.name || 'Unknown',
                image: user.image || '',
                googleId: account.providerAccountId,
              },
              $setOnInsert: {
                role: 'user',
                status: 'active',
              }
            },
            { upsert: true, new: true }
          );

          if (savedUser) {
            user.id = savedUser._id.toString();
            if (user.email.toLowerCase() === 'imranshuvo101@gmail.com') {
              (user as any).role = 'super_admin';
            }
          }
          return true;
        } catch (error) {
          console.error('Error in Google signIn:', error);
          return true;
        }
      }
      return true;
    },
  },
  };
});
