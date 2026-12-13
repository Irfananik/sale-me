import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { MongoClient } from 'mongodb';
import { CandidateProfile } from '@/models/CandidateProfile';
import { connectDB } from '@/lib/db';
import { sendOtpEmail } from '@/lib/mailer';

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  throw new Error('Please define the MONGODB_URI environment variable in .env.local');
}

const globalForMongo = globalThis as typeof globalThis & {
  betterAuthMongoClient?: MongoClient;
};

export const client =
  globalForMongo.betterAuthMongoClient ?? new MongoClient(mongoUri);

if (process.env.NODE_ENV !== 'production') {
  globalForMongo.betterAuthMongoClient = client;
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: mongodbAdapter(client.db()),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: true,
        defaultValue: 'candidate',
        input: true,
      },
      companyName: {
        type: 'string',
        required: false,
        defaultValue: '',
        input: true,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: {
            ...user,
            role: user.role === 'recruiter' ? 'recruiter' : 'candidate',
          },
        }),
        after: async (user) => {
          if (user.role !== 'candidate') return;

          await connectDB();
          const existingProfile = await CandidateProfile.exists({ userId: user.id });
          if (existingProfile) return;

          await CandidateProfile.create({
            userId: user.id,
            fullName: user.name,
            avatarUrl: user.image || '',
            headline: 'Full-Stack Web Developer',
            bio: '',
            skills: [],
            experienceYears: 0,
            location: 'Kyoto, Japan',
            availability: 'actively_looking',
            education: [],
            workHistory: [],
            isFreshGraduate: false,
            profileViewsCount: 0,
            feedbackCount: 0,
            invitationsCount: 0,
          });
        },
      },
      update: {
        before: async (user) => {
          if ('role' in user) return false;
        },
      },
    },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 600,
      allowedAttempts: 5,
      storeOTP: 'hashed',
      sendVerificationOnSignUp: true,
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendOtpEmail({ to: email, otp, type });
      },
    }),
  ],
});
