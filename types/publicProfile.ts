export type PublicProfileRole = 'CANDIDATE' | 'RECRUITER' | 'ADMIN';

export interface UserPublicProfileData {
  id: string;
  name: string;
  avatar: string;
  role: PublicProfileRole;
  isVerified: boolean;
  title: string;
  designation: string;
  companyName: string;
  location: string;
  bio: string;
  headline: string;
  topSkills: string[];
  viewProfileUrl: string | null;
}
