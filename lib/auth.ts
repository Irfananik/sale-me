import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { MongoClient, ObjectId, type Document as MongoDocument } from 'mongodb';
import { CandidateProfile } from '@/models/CandidateProfile';
import { connectDB } from '@/lib/db';
import { sendOtpEmail } from '@/lib/mailer';
import { isPersonalEmailAddress } from '@/lib/emailDomains';
import { generateRolePublicId } from '@/lib/publicId';

const mongoUri = process.env.MONGODB_URI;
export const adminEmails = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

interface AuthDatabaseUser extends MongoDocument {
  email: string;
  role?: string;
  status?: string;
  publicId?: string;
}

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
      status: {
        type: 'string',
        required: false,
        defaultValue: 'active',
        input: false,
      },
      profileSetupPending: {
        type: 'boolean',
        required: false,
        defaultValue: false,
        input: false,
      },
      publicId: {
        type: 'string',
        required: false,
        input: false,
      },
      preferredTheme: {
        type: 'string',
        required: false,
        defaultValue: 'system',
        input: false,
      },
      preferredLocale: {
        type: 'string',
        required: false,
        defaultValue: 'en',
        input: false,
      },
      deletedAt: {
        type: 'date',
        required: false,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const isAllowlistedAdmin = adminEmails.includes(user.email.toLowerCase());
          const role = isAllowlistedAdmin
            ? 'admin'
            : user.role === 'recruiter'
              ? 'recruiter'
              : 'candidate';
          return {
            data: {
              ...user,
              role,
              publicId: await generateRolePublicId(role),
              status: isAllowlistedAdmin
                ? 'active'
                : user.role === 'recruiter' && isPersonalEmailAddress(user.email)
                  ? 'pending_approval'
                  : 'active',
              profileSetupPending: !isAllowlistedAdmin && Boolean(user.name),
            },
          };
        },
        after: async (user) => {
          if (user.role !== 'candidate' || user.status === 'pending_profile') return;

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
    session: {
      create: {
        before: async (session) => {
          if (!ObjectId.isValid(session.userId)) return;

          const userCollection =
            client.db().collection<AuthDatabaseUser>('user');
          const user = await userCollection.findOne({
            _id: new ObjectId(session.userId),
          });
          if (
            !user ||
            !adminEmails.includes(user.email.toLowerCase()) ||
            user.role === 'admin'
          ) {
            return;
          }

          await userCollection.updateOne(
            { _id: user._id },
            {
              $set: {
                role: 'admin',
                status: 'active',
                publicId: user.publicId?.startsWith('SMA-')
                  ? user.publicId
                  : await generateRolePublicId('admin'),
              },
            }
          );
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
      disableSignUp: false,
      sendVerificationOnSignUp: true,
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendOtpEmail({ to: email, otp, type });
      },
    }),
  ],
});
