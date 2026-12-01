import { db, password, passwordHash, phone } from "./shared/core.js";
const userId = process.env.ADMIN_USER_ID ?? "admin";
try {
  const p = password.parse(process.env.ADMIN_PASSWORD);
  const mobile = phone.parse(process.env.ADMIN_PHONE);
  if (p.startsWith("replace-with"))
    throw new Error("Set a real admin password");
  await db.staff.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      name: "Administrator",
      phone: mobile,
      passwordHash: passwordHash(p),
      role: "ADMIN",
    },
  });
  console.log("Admin bootstrap complete");
} finally {
  await db.$disconnect();
}
