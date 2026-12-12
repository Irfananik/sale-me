import { CandidateProfileData } from '@/types';

export const MOCK_CANDIDATES: CandidateProfileData[] = [
  {
    id: 'cand-1',
    fullName: 'Kenji Takahashi',
    headline: 'Full-Stack TypeScript & Next.js Engineer',
    bio: 'Building scalable SaaS web applications with React, Next.js, Node.js, and MongoDB. Passionate about clean architecture and fast UX.',
    skills: ['Next.js', 'TypeScript', 'React', 'MongoDB', 'Tailwind CSS'],
    experienceYears: 3,
    location: 'Kyoto, Japan',
    availability: 'actively_looking',
    education: [
      {
        id: 'edu-1',
        degree: 'MSc',
        fieldOfStudy: 'Applied Information Technology',
        institution: 'KCGI',
        graduationYear: 2027,
      },
    ],
    workHistory: [
      {
        id: 'work-1',
        jobTitle: 'Full-Stack Developer',
        company: 'Kyoto Digital Studio',
        location: 'Kyoto, Japan',
        startDate: '2024-04',
        endDate: '',
        isCurrent: true,
        description: 'Building Next.js SaaS applications and REST APIs with MongoDB.',
      },
    ],
    isFreshGraduate: false,
    profileViewsCount: 42,
    feedbackCount: 5,
    invitationsCount: 3,
  },
  {
    id: 'cand-2',
    fullName: 'Amina Rahman',
    headline: 'Frontend Developer | React & UI Systems Specialist',
    bio: 'Focused on accessible design systems, responsive dashboards, and modern frontend state management.',
    skills: ['React', 'JavaScript', 'Tailwind CSS', 'Figma', 'Redux'],
    experienceYears: 2,
    location: 'Tokyo, Japan',
    availability: 'open_to_offers',
    education: [
      {
        id: 'edu-2',
        degree: 'B.Sc.',
        fieldOfStudy: 'Computer Science & Engineering',
        institution: 'AIUB',
        graduationYear: 2025,
      },
    ],
    profileViewsCount: 31,
    feedbackCount: 3,
    invitationsCount: 2,
  },
  {
    id: 'cand-3',
    fullName: 'David Morales',
    headline: 'Backend & Cloud Infrastructure Engineer',
    bio: 'Designing high-throughput REST APIs, database indexing strategies, and containerized deployments.',
    skills: ['Node.js', 'Express', 'MongoDB', 'Docker', 'Python'],
    experienceYears: 5,
    location: 'Osaka, Japan',
    availability: 'actively_looking',
    education: [
      {
        id: 'edu-3',
        degree: 'M.Eng.',
        fieldOfStudy: 'Software Engineering',
        institution: 'Osaka University',
        graduationYear: 2023,
      },
    ],
    profileViewsCount: 68,
    feedbackCount: 9,
    invitationsCount: 6,
  },
   {
    id: 'cand-4',
    fullName: 'Vanilling Vanilla',
    headline: 'OS Engineer | Cloud & DevOps Specialist',
    bio: 'Designing high-throughput REST APIs, database indexing strategies, and containerized deployments.',
    skills: ['C', 'C++', 'Linux', 'Docker', 'Python'],
    experienceYears: 5,
    location: 'Osaka, Japan',
    availability: 'actively_looking',
    education: [
      {
        id: 'edu-4',
        degree: 'M.Eng.',
        fieldOfStudy: 'Software Engineering',
        institution: 'Osaka University',
        graduationYear: 2023,
      },
    ],
    profileViewsCount: 68,
    feedbackCount: 9,
    invitationsCount: 6,
  },
];


export interface ProfileViewItem {
  id: string;
  recruiterName: string;
  companyName: string;
  roleTitle: string;
  viewedAt: string;
}

export interface FeedbackNoteItem {
  id: string;
  recruiterName: string;
  companyName: string;
  comment: string;
  createdAt: string;
}

export interface InterviewInviteItem {
  id: string;
  companyName: string;
  recruiterName: string;
  jobRole: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  sentAt: string;
}

export const MOCK_PROFILE_VIEWS: ProfileViewItem[] = [
  {
    id: 'view-1',
    recruiterName: 'Haruka Sato',
    companyName: 'Kyoto Cloud Labs',
    roleTitle: 'Senior Technical Recruiter',
    viewedAt: '2 hours ago',
  },
  {
    id: 'view-2',
    recruiterName: 'Marcus Vance',
    companyName: 'NextWave FinTech',
    roleTitle: 'Engineering Manager',
    viewedAt: '1 day ago',
  },
  {
    id: 'view-3',
    recruiterName: 'Yuki Tanaka',
    companyName: 'Kansai Digital Systems',
    roleTitle: 'Talent Acquisition Lead',
    viewedAt: '3 days ago',
  },
];

// MOCK_FEEDBACK_NOTES
export const MOCK_FEEDBACK_NOTES: FeedbackNoteItem[] = [
  {
    id: 'fb-1',
    recruiterName: 'Haruka Sato',
    companyName: 'Kyoto Cloud Labs',
    comment:
      'Strong Next.js and TypeScript portfolio. Adding a live deployment link or architecture diagram for your MongoDB projects would make your profile stand out even more.',
    createdAt: '2 hours ago',
  },
  {
    id: 'fb-2',
    recruiterName: 'Marcus Vance',
    companyName: 'NextWave FinTech',
    comment:
      'Great full-stack foundation. We are actively looking for engineers comfortable with App Router server actions.',
    createdAt: '1 day ago',
  },
];

export const MOCK_INTERVIEW_INVITES: InterviewInviteItem[] = [
  {
    id: 'inv-1',
    companyName: 'Kyoto Cloud Labs',
    recruiterName: 'Haruka Sato',
    jobRole: 'Full-Stack Web Developer (Next.js / Node.js)',
    message:
      'Hi! We reviewed your profile on sale-me and would love to invite you for a 30-minute technical chat with our engineering team next week.',
    status: 'pending',
    sentAt: '1 hour ago',
  },
  {
    id: 'inv-2',
    companyName: 'NextWave FinTech',
    recruiterName: 'Marcus Vance',
    jobRole: 'Frontend Engineer (React / TypeScript)',
    message:
      'Your UI architecture skills match an upcoming product launch. Are you available for an introductory call?',
    status: 'accepted',
    sentAt: '2 days ago',
  },
];