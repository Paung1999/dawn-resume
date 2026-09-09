import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const demoPassword = "DemoPass123!";

async function main() {
  const passwordHash = await bcrypt.hash(demoPassword, 12);
  const user = await prisma.user.upsert({
    where: { email: "demo@dawn.local" },
    update: { name: "Dawn Demo User", passwordHash },
    create: {
      email: "demo@dawn.local",
      name: "Dawn Demo User",
      passwordHash,
      preferences: { create: { targetRole: "Senior Product Engineer", experienceLevel: "Senior" } }
    }
  });

  const existingResume = await prisma.resume.findFirst({
    where: { userId: user.id, name: "Senior Product Engineer" }
  });
  const resume = existingResume ?? await prisma.resume.create({
    data: {
      userId: user.id,
      name: "Senior Product Engineer",
      templateKey: "classic",
      contentJson: {
        contact: { name: "Dawn Demo User", email: "demo@dawn.local", location: "Remote" },
        summary: "Product-minded engineer building reliable TypeScript and React systems.",
        experience: [{
          company: "Northstar Labs",
          title: "Senior Product Engineer",
          bullets: [
            "Built TypeScript APIs and React experiences used by 40,000 customers.",
            "Improved application performance by 35% through caching and query optimization."
          ]
        }],
        skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "Prisma"],
        education: [{ school: "Example University", degree: "B.S. Computer Science" }]
      },
      plainText: "Dawn Demo User demo@dawn.local Remote summary Product-minded engineer building reliable TypeScript and React systems. Northstar Labs Senior Product Engineer Built TypeScript APIs and React experiences used by 40,000 customers. Improved application performance by 35% through caching and query optimization. TypeScript React Node.js PostgreSQL Prisma Example University B.S. Computer Science",
      status: "ACTIVE",
      versions: {
        create: {
          versionNumber: 1,
          contentJson: {
            summary: "Product-minded engineer building reliable TypeScript and React systems.",
            experience: ["Built TypeScript APIs and React experiences used by 40,000 customers."],
            skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "Prisma"]
          },
          plainText: "Product-minded engineer building reliable TypeScript and React systems. Built TypeScript APIs and React experiences used by 40,000 customers. TypeScript React Node.js PostgreSQL Prisma",
          createdBy: user.id
        }
      }
    }
  });

  const existingJob = await prisma.jobDescription.findFirst({
    where: { userId: user.id, title: "Senior Full-Stack Engineer", company: "Bright Pixel" }
  });
  const job = existingJob ?? await prisma.jobDescription.create({
    data: {
      userId: user.id,
      title: "Senior Full-Stack Engineer",
      company: "Bright Pixel",
      sourceText: "We are looking for a Senior Full-Stack Engineer with TypeScript, React, Node.js, PostgreSQL, Prisma, REST API, testing, and cloud experience. You will build product features with design and improve reliability and performance.",
      normalizedText: "We are looking for a Senior Full-Stack Engineer with TypeScript, React, Node.js, PostgreSQL, Prisma, REST API, testing, and cloud experience. You will build product features with design and improve reliability and performance."
    }
  });

  console.log({
    message: "Seed complete",
    demoLogin: { email: user.email, password: demoPassword },
    resumeId: resume.id,
    jobId: job.id
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
