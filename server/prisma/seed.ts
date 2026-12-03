import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (
    process.env.ADMIN_EMAIL || 'admin@gaptykhong.vn'
  ).toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Thekhai02!';
  const adminName = process.env.ADMIN_NAME || 'Admin Gặp tý không';

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  // Xóa tài khoản admin mặc định cũ nếu còn tồn tại
  await prisma.user.deleteMany({
    where: { email: 'admin@hanoivibes.vn' },
  });

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      passwordHash,
      role: Role.ADMIN,
    },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  console.log('Seeded default admin account:', admin);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
