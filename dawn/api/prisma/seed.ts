import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The demo seed script cannot run in production.");
  }

  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!demoPassword) {
    throw new Error("SEED_DEMO_PASSWORD must be set before running the seed script.");
  }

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
