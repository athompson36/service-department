import prisma from "../src/lib/prisma";

async function linkApiKeyToUser() {
  try {
    // Find Rod's user
    const rod = await prisma.user.findUnique({
      where: { email: "rod@servicedepartment.com" },
    });

    if (!rod) {
      console.log("❌ Rod user not found");
      return;
    }

    console.log("✅ Rod user found:", rod.id, rod.email);

    // Find the API key (Rod's API Key)
    const apiKey = await prisma.apiKey.findFirst({
      where: {
        name: { contains: "Rod" },
        isActive: true,
      },
    });

    if (!apiKey) {
      console.log("❌ API key not found");
      return;
    }

    console.log("✅ API key found:", apiKey.id, apiKey.name);
    console.log("Current userId:", apiKey.userId || "NULL");

    // Link the API key to Rod's user
    const updated = await prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { userId: rod.id },
    });

    console.log("✅ API key linked to user");
    console.log("New userId:", updated.userId);

    await prisma.$disconnect();
  } catch (error: any) {
    console.error("Error:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

linkApiKeyToUser();









