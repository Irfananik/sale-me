import { connectDB } from '@/lib/db';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';
import { InterviewInvite } from '@/models/InterviewInvite';

export async function ensureSeedData() {
  await connectDB();

  const existingCount = await CandidateProfile.countDocuments();
  if (existingCount > 0) {
    return { seeded: false, count: existingCount };
  }

  const createdCandidates = await CandidateProfile.insertMany([
    {
      fullName: 'Kenji Takahashi',
      avatarUrl: '',
      headline: 'Full-Stack Next.js & TypeScript Developer',
      bio: 'Building scalable web applications and cloud-native APIs with Next.js App Router, TypeScript, and MongoDB.',
      skills: ['Next.js', 'TypeScript', 'React', 'Node.js', 'MongoDB', 'Tailwind CSS'],
      experienceYears: 3,
      location: 'Kyoto, Japan',
      availability: 'actively_looking',
      education: [
        {
          degree: 'M.Sc.',
          fieldOfStudy: 'Applied Information Technology',
          institution: 'The Kyoto College of Graduate Studies for Informatics',
          graduationYear: 2027,
        },
      ],
      workHistory: [
        {
          jobTitle: 'Frontend & Full-Stack Developer',
          company: 'Kyoto Digital Studio',
          startDate: '2025-06',
          endDate: 'Present',
          isCurrent: true,
          description:
            'Developing responsive Next.js and TypeScript web applications and REST API integrations.',
        },
      ],
      profileViewsCount: 42,
      feedbackCount: 2,
      invitationsCount: 2,
    },
    {
      fullName: 'Aoi Nakamura',
      avatarUrl: '',
      headline: 'Backend Systems & Cloud Infrastructure Engineer',
      bio: 'Experienced in Python, PostgreSQL, Docker, and high-throughput microservices architecture.',
      skills: ['Python', 'PostgreSQL', 'Docker', 'AWS', 'Node.js', 'REST API'],
      experienceYears: 4,
      location: 'Osaka, Japan',
      availability: 'open_to_offers',
      education: [
        {
          degree: 'B.Eng.',
          fieldOfStudy: 'Computer Science',
          institution: 'Osaka University',
          graduationYear: 2022,
        },
      ],
      workHistory: [
        {
          jobTitle: 'Backend Engineer',
          company: 'Kansai FinTech Labs',
          startDate: '2022-04',
          endDate: 'Present',
          isCurrent: true,
          description: 'Designed distributed payment APIs and automated CI/CD deployment pipelines.',
        },
      ],
      profileViewsCount: 68,
      feedbackCount: 1,
      invitationsCount: 1,
    },
    {
      fullName: 'Riku Sato',
      avatarUrl: '',
      headline: 'Frontend UI/UX & React Specialist',
      bio: 'Focused on accessible design systems, interactive data visualizations, and modern frontend performance.',
      skills: ['React', 'TypeScript', 'Tailwind CSS', 'Next.js', 'Figma'],
      experienceYears: 2,
      location: 'Tokyo, Japan',
      availability: 'actively_looking',
      education: [
        {
          degree: 'B.Sc.',
          fieldOfStudy: 'Information Design',
          institution: 'Tokyo Denki University',
          graduationYear: 2024,
        },
      ],
      workHistory: [],
      profileViewsCount: 31,
      feedbackCount: 1,
      invitationsCount: 0,
    },
  ]);

  const primaryCandidate = createdCandidates[0];

  await FeedbackNote.insertMany([
    {
      candidateId: primaryCandidate._id,
      recruiterName: 'Haruka Sato',
      companyName: 'Kyoto Cloud Labs',
      comment:
        'Strong full-stack Next.js and TypeScript portfolio. Clean architecture and clear API documentation.',
      isFlagged: false,
    },
    {
      candidateId: primaryCandidate._id,
      recruiterName: 'Daiki Mori',
      companyName: 'Kansai Web Systems',
      comment:
        'Impressed by hands-on MongoDB schema design and rapid prototyping speed. Would love to schedule a technical chat.',
      isFlagged: false,
    },
  ]);

  await InterviewInvite.insertMany([
    {
      candidateId: primaryCandidate._id,
      recruiterName: 'Haruka Sato',
      companyName: 'Kyoto Cloud Labs',
      jobRole: 'Full-Stack Web Developer (New Grad / Junior)',
      message:
        'Hi Kenji, we reviewed your profile on sale-me and would like to invite you to a 30-minute technical conversation next week.',
      status: 'pending',
    },
    {
      candidateId: primaryCandidate._id,
      recruiterName: 'Daiki Mori',
      companyName: 'Kansai Web Systems',
      jobRole: 'Frontend Software Engineer',
      message:
        'Your React and TypeScript background aligns closely with our product team. Are you available for an introductory interview?',
      status: 'accepted',
    },
  ]);

  return { seeded: true, count: createdCandidates.length };
}